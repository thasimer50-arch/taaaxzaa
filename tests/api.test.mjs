import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.mjs';

async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fenix-test-'));
  const { app, storage } = await createApp({ dbPath: path.join(dir, 'test.json') });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  return {
    base,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await storage.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}

async function request(base, pathname, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  let json = null;
  const text = await res.text();
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  const setCookie = res.headers.get('set-cookie');
  return { status: res.status, json, setCookie, text };
}

test('health responde com o adaptador de banco ativo', async () => {
  const ctx = await startServer();
  try {
    const res = await request(ctx.base, '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.ok, true);
    assert.equal(res.json.storage, 'json');
  } finally {
    await ctx.close();
  }
});

test('cadastro, sessão, estado sincronizado e logout', async () => {
  const ctx = await startServer();
  try {
    const register = await request(ctx.base, '/api/auth/register', {
      method: 'POST',
      body: { email: 'Jogador@Fenix.dev', password: 'senha-forte-123' }
    });
    assert.equal(register.status, 201);
    assert.equal(register.json.user.email, 'jogador@fenix.dev');
    assert.ok(register.setCookie.includes('fenix_sid='));
    assert.ok(register.setCookie.includes('HttpOnly'));
    const cookie = register.setCookie.split(';')[0];

    const me = await request(ctx.base, '/api/auth/me', { cookie });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.email, 'jogador@fenix.dev');

    const saved = await request(ctx.base, '/api/state', {
      method: 'PUT',
      cookie,
      body: { state: { settings: { accent: '#ff7a1a' }, installed: { wikipedia: { installedAt: 1 } } } }
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.revision, 1);

    const loaded = await request(ctx.base, '/api/state', { cookie });
    assert.equal(loaded.status, 200);
    assert.equal(loaded.json.state.settings.accent, '#ff7a1a');
    assert.equal(loaded.json.state.installed.wikipedia.installedAt, 1);

    const logout = await request(ctx.base, '/api/auth/logout', { method: 'POST', cookie });
    assert.equal(logout.status, 200);
    const afterLogout = await request(ctx.base, '/api/auth/me', { cookie });
    assert.equal(afterLogout.status, 401);
  } finally {
    await ctx.close();
  }
});

test('e-mail duplicado e senha inválida são rejeitados', async () => {
  const ctx = await startServer();
  try {
    const first = await request(ctx.base, '/api/auth/register', {
      method: 'POST',
      body: { email: 'dup@fenix.dev', password: 'senha-forte-123' }
    });
    assert.equal(first.status, 201);

    const dup = await request(ctx.base, '/api/auth/register', {
      method: 'POST',
      body: { email: 'dup@fenix.dev', password: 'outra-senha-123' }
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.json.error, 'email_in_use');

    const weak = await request(ctx.base, '/api/auth/register', {
      method: 'POST',
      body: { email: 'weak@fenix.dev', password: '123' }
    });
    assert.equal(weak.status, 400);
    assert.equal(weak.json.error, 'weak_password');

    const login = await request(ctx.base, '/api/auth/login', {
      method: 'POST',
      body: { email: 'dup@fenix.dev', password: 'senha-errada-123' }
    });
    assert.equal(login.status, 401);
    assert.equal(login.json.error, 'invalid_credentials');
  } finally {
    await ctx.close();
  }
});

test('estado exige autenticação e respeita o limite de tamanho', async () => {
  const ctx = await startServer();
  try {
    const anon = await request(ctx.base, '/api/state');
    assert.equal(anon.status, 401);

    const register = await request(ctx.base, '/api/auth/register', {
      method: 'POST',
      body: { email: 'grande@fenix.dev', password: 'senha-forte-123' }
    });
    const cookie = register.setCookie.split(';')[0];
    const huge = await request(ctx.base, '/api/state', {
      method: 'PUT',
      cookie,
      body: { state: { blob: 'x'.repeat(2_100_000) } }
    });
    assert.equal(huge.status, 413);
    assert.equal(huge.json.error, 'state_too_large');
  } finally {
    await ctx.close();
  }
});

test('leitor bloqueia destinos internos (SSRF)', async () => {
  const ctx = await startServer();
  try {
    for (const target of ['http://127.0.0.1:8080/', 'http://localhost/', 'http://169.254.169.254/latest/meta-data/', 'file:///etc/passwd']) {
      const res = await request(ctx.base, `/api/reader?url=${encodeURIComponent(target)}`);
      assert.ok([400, 403].includes(res.status), `${target} deveria ser bloqueado (recebeu ${res.status})`);
    }
  } finally {
    await ctx.close();
  }
});
