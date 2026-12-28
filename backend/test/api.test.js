const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const password = 'test-only-long-private-password';
const replacement = 'test-only-replacement-password';
const legacyId = 'deadbeef';
const ngo = { name: 'Test NGO', email: 'test@example.test', whatsapp: '123456789', city: 'Test City', uf: 'SP' };

test('Legacy migration and private credentials with isolated SQLite API', async t => {
    const dir = await mkdtemp(path.join(tmpdir(), 'be-the-hero-'));
    process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
    const db = require('../src/database/connection');
    const app = require('../src/index');
    const { hashToken } = require('../src/auth/session');
    t.after(async () => {
        await db.destroy();
        await rm(dir, { recursive: true, force: true });
        delete process.env.DATABASE_PATH;
    });
    // Reproduce a legacy database BEFORE migration; never read the tracked DB.
    await db.migrate.up({ name: '20200325022717_create_ongs.js' });
    await db.migrate.up({ name: '20200325024112_create_incidents.js' });
    await db('ongs').insert({ id: legacyId, ...ngo });
    await db('incidents').insert({ ong_id: legacyId, title: 'Legacy case', description: 'Retained', value: 10 });
    await db.migrate.latest();
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    t.after(async () => new Promise(resolve => server.close(resolve)));

    const root = 'http://127.0.0.1:' + server.address().port;
    const request = (endpoint, method = 'GET', body, authorization, headers = {}) => fetch(root + endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}), ...headers },
        ...(body ? { body: JSON.stringify(body) } : {})
    });
    const bearer = token => `Bearer ${token}`;
    const login = async (id, secret = password) => request('/sessions', 'POST', { id, password: secret });
    const register = async data => {
        const result = await request('/ongs', 'POST', { ...ngo, password, ...data });
        assert.equal(result.status, 200);
        return (await result.json()).id;
    };
    let ownerId, otherId, ownerToken, otherToken, incidentId;

    await t.test('legacy account remains intact and locked; public data contains no secrets', async () => {
        assert.equal((await db('ongs').where({ id: legacyId }).first()).password_hash, null);
        assert.equal((await db('incidents').where({ ong_id: legacyId }).first()).title, 'Legacy case');
        assert.equal((await login(legacyId)).status, 401);
        assert.equal((await request('/sessions', 'POST', { id: legacyId })).status, 401);
        assert.equal((await request('/profile', 'GET', undefined, legacyId)).status, 401);
        const directory = await (await request('/ongs')).json();
        assert.deepEqual(Object.keys(directory[0]).sort(), ['city', 'email', 'id', 'name', 'uf', 'whatsapp']);
    });

    await t.test('registration, scrypt hashes, private login and opaque hashed sessions', async () => {
        assert.equal((await request('/ongs', 'POST', { ...ngo, password: 'short' })).status, 400);
        assert.equal((await request('/ongs', 'POST', { ...ngo, password, email: 'invalid' })).status, 400);
        ownerId = await register({ name: 'Owner' });
        otherId = await register({ name: 'Other' });
        const stored = await db('ongs').where({ id: ownerId }).first();
        assert.match(stored.password_hash, /^scrypt:v1:[a-f0-9]{32}:[a-f0-9]{128}$/);
        assert.notEqual(stored.password_hash, (await db('ongs').where({ id: otherId }).first()).password_hash);
        assert.equal((await login(ownerId, 'incorrect-password')).status, 401);
        const signIn = await login(ownerId);
        assert.equal(signIn.status, 200);
        assert.equal(signIn.headers.get('cache-control'), 'no-store');
        const payload = await signIn.json();
        assert.equal(payload.id, ownerId);
        assert.match(payload.token, /^[a-f0-9]{64}$/);
        assert.ok(payload.expiresAt > Date.now());
        assert.equal('password_hash' in payload, false);
        ownerToken = payload.token;
        otherToken = (await (await login(otherId)).json()).token;
        const row = await db('sessions').where({ token_hash: hashToken(ownerToken) }).first();
        assert.equal(row.ong_id, ownerId);
        assert.notEqual(row.token_hash, ownerToken);
    });

    await t.test('authentication and ownership on profile, incident create and delete', async () => {
        const incident = { title: 'Case', description: 'Test', value: 10 };
        for (const invalid of [undefined, ownerId, bearer(ownerId), bearer('a'.repeat(64))]) {
            assert.equal((await request('/profile', 'GET', undefined, invalid)).status, 401);
            assert.equal((await request('/incidents', 'POST', incident, invalid)).status, 401);
        }
        assert.equal((await request('/incidents', 'POST', { ...incident, value: -10 }, bearer(ownerToken))).status, 400);
        const created = await request('/incidents', 'POST', { ...incident, ong_id: otherId }, bearer(ownerToken));
        assert.equal(created.status, 200);
        incidentId = (await created.json()).id;
        const ownerProfile = await (await request('/profile', 'GET', undefined, bearer(ownerToken))).json();
        assert.equal(ownerProfile[0].ong_id, ownerId);
        assert.deepEqual(await (await request('/profile', 'GET', undefined, bearer(otherToken))).json(), []);
        const listing = await request('/incidents?page=1');
        assert.equal(listing.status, 200);
        assert.equal(listing.headers.get('x-total-count'), '2');
        assert.ok((await listing.json()).every(item => !('password_hash' in item) && !('token_hash' in item)));
        assert.equal((await request('/incidents?page=-1')).status, 400);
        assert.equal((await request('/incidents/' + incidentId, 'DELETE', undefined, bearer(otherToken))).status, 403);
        assert.equal((await request('/incidents/' + incidentId, 'DELETE', undefined, ownerId)).status, 401);
        assert.equal((await request('/incidents/' + incidentId, 'DELETE', undefined, bearer(ownerToken))).status, 204);
        assert.equal((await request('/incidents/' + incidentId, 'DELETE', undefined, bearer(ownerToken))).status, 404);
    });

    await t.test('expiration, logout revocation and offline legacy recovery', async () => {
        await db('sessions').where({ token_hash: hashToken(otherToken) }).update({ expires_at: Date.now() - 1 });
        assert.equal((await request('/profile', 'GET', undefined, bearer(otherToken))).status, 401);
        assert.equal((await request('/sessions', 'DELETE', undefined, bearer(ownerToken))).status, 204);
        assert.equal((await request('/profile', 'GET', undefined, bearer(ownerToken))).status, 401);
        const resetScript = path.resolve(__dirname, '../scripts/reset-ong-password.js');
        const reset = (id, confirm) => spawnSync(process.execPath, [resetScript, id, confirm], {
            env: process.env, input: replacement, encoding: 'utf8', timeout: 15000
        });
        assert.notEqual(reset(legacyId, '--unverified').status, 0);
        assert.equal((await db('ongs').where({ id: legacyId }).first()).password_hash, null);
        assert.equal(reset(legacyId, '--verified-owner').status, 0);
        const recovered = await login(legacyId, replacement);
        assert.equal(recovered.status, 200);
        const recoveredToken = (await recovered.json()).token;
        assert.equal((await (await request('/profile', 'GET', undefined, bearer(recoveredToken))).json())[0].title, 'Legacy case');
        const newSession = (await (await login(ownerId)).json()).token;
        assert.equal(reset(ownerId, '--verified-owner').status, 0);
        assert.equal((await request('/profile', 'GET', undefined, bearer(newSession))).status, 401);
        assert.equal((await login(ownerId)).status, 401);
    });

    await t.test('CORS and credential rate limit', async () => {
        assert.equal((await request('/ongs', 'GET', undefined, undefined, { Origin: 'https://untrusted.example' })).status, 403);
        assert.equal((await request('/ongs', 'GET', undefined, undefined, { Origin: 'http://localhost:5173' })).headers.get('access-control-allow-origin'), 'http://localhost:5173');
        let rateLimited = false;
        for (let i = 0; i < 21; ++i) {
            if ((await request('/sessions', 'POST', { id: 'missing' })).status === 429) { rateLimited = true; break; }
        }
        assert.ok(rateLimited);
        const production = origin => spawnSync(process.execPath, ['-e', "require('./src/index')"], {
            cwd: path.resolve(__dirname, '..'),
            env: { ...process.env, NODE_ENV: 'production', CORS_ORIGINS: origin },
            encoding: 'utf8', timeout: 15000
        });
        assert.notEqual(production('*').status, 0);
        assert.notEqual(production('http://example.test').status, 0);
        assert.equal(production('https://example.test').status, 0);
    });
});
