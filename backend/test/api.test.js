const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');

test('SQLite migrations and NGO/incident API contract', async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'be-the-hero-'));
    process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');
    const db = require('../src/database/connection');
    const app = require('../src/index');
    await db.migrate.latest();
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    t.after(async () => {
        await new Promise(resolve => server.close(resolve));
        await db.destroy();
        await rm(dir, { recursive: true, force: true });
        delete process.env.DATABASE_PATH;
    });
    const root = 'http://127.0.0.1:' + server.address().port;
    const request = (endpoint, method = 'GET', body, id) => fetch(root + endpoint, {
        method,
        headers: { 'Content-Type': 'application/json', ...(id ? { Authorization: id } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const create = await request('/ongs', 'POST', { name: 'Test NGO', email: 'test@example.test', whatsapp: '123456789', city: 'Test City', uf: 'SP' });
    assert.equal(create.status, 200);
    const { id: ongId } = await create.json();
    assert.equal((await request('/sessions', 'POST', { id: ongId })).status, 200);
    assert.equal((await request('/sessions', 'POST', { id: 'missing' })).status, 400);
    const incident = await request('/incidents', 'POST', { title: 'Case', description: 'Test', value: 10 }, ongId);
    assert.equal(incident.status, 200);
    const { id } = await incident.json();
    const listing = await request('/incidents?page=1');
    assert.equal(listing.status, 200);
    assert.equal(listing.headers.get('x-total-count'), '1');
    assert.equal((await listing.json())[0].title, 'Case');
    assert.equal((await (await request('/profile', 'GET', undefined, ongId)).json()).length, 1);
    assert.equal((await request('/incidents/' + id, 'DELETE', undefined, 'other')).status, 401);
    assert.equal((await request('/incidents/' + id, 'DELETE', undefined, ongId)).status, 204);
    assert.equal((await request('/incidents/' + id, 'DELETE', undefined, ongId)).status, 404);
});
