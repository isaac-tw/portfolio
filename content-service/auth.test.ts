import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  onRequestPost as grantAccess,
  onRequestGet as accessStatus,
  onRequestDelete as clearAccess,
  onRequestOptions as options
} from './functions/api/access.ts';
import { createSession, hasSession } from './auth.ts';

const origin = 'https://www.isaac-tw.dev';
const password = 'a-long-random-shared-password-for-tests';
const salt = '0123456789abcdef0123456789abcdef';
const hash = Array.from(new Uint8Array(await crypto.subtle.digest(
  'SHA-256', new TextEncoder().encode(`${salt}:${password}`)
)), byte => byte.toString(16).padStart(2, '0')).join('');
const env = {
  PUBLIC_ORIGIN: origin,
  AUTH_PASSWORD_SALT: salt,
  AUTH_PASSWORD_HASH: hash,
  AUTH_SESSION_KEY: 'test-session-signing-key-with-at-least-32-bytes'
};

function request(path: string, method = 'GET', body?: { password: string } | null, requestOrigin = origin, cookie?: string): Request {
  return new Request(`https://content.isaac-tw.dev${path}`, {
    method,
    headers: {
      Origin: requestOrigin,
      ...(body && { 'Content-Type': 'application/json' }),
      ...(cookie && { Cookie: cookie })
    },
    ...(body && { body: JSON.stringify(body) })
  });
}

test('one password issues a session reusable by protected content', async() => {
  const denied = await grantAccess({ request: request('/api/access', 'POST', { password: 'wrong' }), env });
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.get('Set-Cookie'), null);
  const locked = await accessStatus({ request: request('/api/access'), env });
  assert.deepEqual(await locked.json(), { hasAccess: false });

  const granted = await grantAccess({ request: request('/api/access', 'POST', { password }), env });
  assert.equal(granted.status, 204);
  const cookie = granted.headers.get('Set-Cookie');
  assert.ok(cookie);
  assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
  const tokenCookie = cookie.split(';')[0];
  assert.equal(await hasSession(request('/protected/file', 'GET', null, origin, tokenCookie), env), true);
  const status = await accessStatus({ request: request('/api/access', 'GET', null, origin, tokenCookie), env });
  assert.deepEqual(await status.json(), { hasAccess: true });
});

test('tampering, expiration and password rotation invalidate sessions', async() => {
  const now = 1_800_000_000_000;
  const token = await createSession(env, now);
  const valid = request('/protected/file', 'GET', null, origin, `__Host-portfolio_access=${token}`);
  assert.equal(await hasSession(valid, env, now), true);
  assert.equal(await hasSession(valid, env, now + 8 * 60 * 60 * 1000), false);

  const parts = token.split('.');
  const signature = parts[3];
  const replacement = signature.startsWith('A') ? 'B' : 'A';
  const tamperedToken = [...parts.slice(0, 3), `${replacement}${signature.slice(1)}`].join('.');
  const tampered = request('/protected/file', 'GET', null, origin, `__Host-portfolio_access=${tamperedToken}`);
  assert.equal(await hasSession(tampered, env, now), false);
  assert.equal(await hasSession(valid, { ...env, AUTH_PASSWORD_HASH: 'a'.repeat(64) }, now), false);
});

test('only the configured site may use cookie endpoints', async() => {
  const foreign = request('/api/access', 'POST', { password }, 'https://attacker.example');
  assert.equal((await grantAccess({ request: foreign, env })).status, 403);
  const preflight = options({ request: request('/api/access', 'OPTIONS', null, origin), env });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('Access-Control-Allow-Methods') ?? '', /DELETE/);
  assert.equal((await options({ request: request('/api/access', 'OPTIONS', null, 'https://attacker.example'), env })).status, 403);
  assert.equal((await grantAccess({ request: request('/api/access', 'POST', { password }), env: {} })).status, 503);
});

test('oversized password requests are rejected before verification', async() => {
  const oversized = request('/api/access', 'POST', { password: 'a'.repeat(1025) });
  assert.equal((await grantAccess({ request: oversized, env })).status, 413);
});

test('deleting access clears the browser cookie', () => {
  const result = clearAccess({ request: request('/api/access', 'DELETE'), env });
  assert.equal(result.status, 204);
  const cookie = result.headers.get('Set-Cookie');
  assert.ok(cookie);
  assert.match(cookie, /Max-Age=0; HttpOnly; Secure/);
});
