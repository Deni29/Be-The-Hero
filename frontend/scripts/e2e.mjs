import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const backend = resolve(repo, 'backend');
const require = createRequire(resolve(backend, 'package.json'));
const express = require('express');
const temporary = await mkdtemp(resolve(tmpdir(), 'be-the-hero-e2e-'));
const originalCwd = process.cwd();
const previousDB = process.env.DATABASE_PATH;
const servers = [];
let db;
let browser;
async function listen(app, port = 0) {
    const server = app.listen(port, '127.0.0.1');
    servers.push(server);
    await once(server, 'listening');
    return 'http://127.0.0.1:' + server.address().port;
}
function serveBuild(directory, spa = false) {
    const app = express();
    app.use(express.static(directory));
    if (spa) app.get('*', (_req, res) => res.sendFile(resolve(directory, 'index.html')));
    return app;
}
async function assertVisible(locator) {
    await locator.waitFor({ state: 'visible', timeout: 15000 });
}
async function assertGone(locator) {
    await locator.waitFor({ state: 'hidden', timeout: 15000 });
}

try {
    // Never use the tracked database, real contact details, or an external API.
    process.env.DATABASE_PATH = resolve(temporary, 'test.sqlite');
    process.chdir(backend);
    db = require('./src/database/connection');
    await db.migrate.latest();
    const api = await listen(require('./src/index'), 3333);
    const web = await listen(serveBuild(resolve(repo, 'frontend/dist'), true));
    const mobile = await listen(serveBuild(resolve(repo, 'mobile/dist')));
    const allowedOrigins = new Set([api, web, mobile]);

    browser = await chromium.launch({
        headless: true,
        executablePath: process.env.CHROMIUM_PATH || undefined,
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.route('**/*', route => allowedOrigins.has(new URL(route.request().url()).origin)
        ? route.continue() : route.abort());
    const errors = [];
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));

    // 1. Real registration, login and case creation (no API mocks).
    await page.goto(web);
    await page.getByRole('link', { name: 'Não tenho cadastro' }).click();
    await page.getByPlaceholder('Nome da ONG').fill('ONG Fictícia E2E');
    await page.getByPlaceholder('E-mail').fill('e2e@example.test');
    await page.getByPlaceholder('WhatsApp').fill('00000000000');
    await page.getByPlaceholder('Cidade').fill('Cidade Teste');
    await page.getByPlaceholder('UF').fill('SP');
    const password = 'test-only-e2e-password';
    await page.getByPlaceholder('Palavra-passe').fill(password);

    const registration = page.waitForResponse(r => r.url() === api + '/ongs' && r.request().method() === 'POST');
    const dialog = page.waitForEvent('dialog');
    const clicking = page.getByRole('button', { name: 'Cadastrar' }).click();
    const alert = await dialog;
    const message = alert.message();
    await alert.accept();
    await clicking;
    const registered = await registration;
    assert.equal(registered.status(), 200);
    const { id } = await registered.json();
    assert.ok(id && message.includes(id));
    await assertVisible(page.getByRole('heading', { name: 'Faça seu logon' }));
    await page.getByPlaceholder('Sua ID').fill(id);
    await page.getByPlaceholder('Palavra-passe').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await assertVisible(page.getByText('Bem vindo, ONG Fictícia E2E'));
    await page.getByRole('link', { name: 'Cadastrar novo caso' }).click();
    await page.getByPlaceholder('Título do caso').fill('Caso E2E');
    await page.getByPlaceholder('Descrição').fill('Descrição fictícia E2E');
    await page.getByPlaceholder('Valor em reais').fill('25.50');
    await page.getByRole('button', { name: 'Cadastrar' }).click();
    await assertVisible(page.getByText('Caso E2E', { exact: true }));

    // 2. Expo web export: real case listing, details, contact controls and back.
    const phone = await context.newPage();
    await phone.setViewportSize({ width: 390, height: 844 });
    phone.on('pageerror', error => errors.push(error.message));
    await phone.goto(mobile);
    await assertVisible(phone.getByText('Caso E2E', { exact: true }));
    await phone.getByText('Ver mais detalhes', { exact: true }).click();
    await assertVisible(phone.getByText('Descrição fictícia E2E', { exact: true }));
    await assertVisible(phone.getByText('WhatsApp', { exact: true }));
    await assertVisible(phone.getByText('E-mail', { exact: true }));
    await phone.getByRole('button', { name: 'Voltar aos casos' }).click();
    await assertVisible(phone.getByText('Caso E2E', { exact: true }));
    // Do not initiate messages, external navigation or payments.

    // 3. Owner deletion, verify persisted state through real public API, logout.
    const incident = await db('incidents').where({ title: 'Caso E2E' }).first();
    assert.ok(incident);
    const card = page.locator('li').filter({ hasText: 'Caso E2E' });
    const deleted = page.waitForResponse(r => r.url() === api + '/incidents/' + incident.id && r.request().method() === 'DELETE');
    await card.getByRole('button', { name: 'Excluir caso Caso E2E' }).click();
    assert.equal((await deleted).status(), 204);
    await assertGone(card);
    const list = await fetch(api + '/incidents?page=1');
    assert.equal(list.status, 200);
    assert.deepEqual(await list.json(), []);
    const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('be-the-hero-session')).token);
    const logout = page.waitForResponse(r => r.url() === api + '/sessions' && r.request().method() === 'DELETE');
    await page.getByRole('button', { name: 'Sair' }).click();
    assert.equal((await logout).status(), 204);
    assert.equal((await fetch(api + '/profile', { headers: { Authorization: 'Bearer ' + token } })).status, 401);
    await assertVisible(page.getByRole('heading', { name: 'Faça seu logon' }));
    assert.equal(await page.evaluate(() => localStorage.getItem('ongId')), null);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('be-the-hero-session')), null);
    assert.deepEqual(errors, []);
    console.log('PASS: registration, login, incident creation, Expo web list/detail/contact UI, deletion and logout (real local API).');
} finally {
    await browser?.close();
    for (const server of servers.reverse()) {
        if (server.listening) await new Promise(resolve => server.close(resolve));
    }
    await db?.destroy();
    process.chdir(originalCwd);
    if (previousDB === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = previousDB;
    await rm(temporary, { recursive: true, force: true });
}
