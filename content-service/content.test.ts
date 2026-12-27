import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from './auth.ts';
import { onRequestGet, onRequestOptions } from './functions/api/content/[[path]].ts';

const origin = 'https://www.isaac-tw.dev';
const authEnv = {
  PUBLIC_ORIGIN: origin,
  AUTH_PASSWORD_SALT: '0123456789abcdef0123456789abcdef',
  AUTH_PASSWORD_HASH: 'a'.repeat(64),
  AUTH_SESSION_KEY: 'test-session-signing-key-with-at-least-32-bytes'
};
const path = ['projects', 'rebalance', 'project.json'];

function request(requestOrigin = origin, cookie?: string): Request {
  return new Request('https://content.isaac-tw.dev/api/content/projects/rebalance/project.json', {
    headers: {
      ...(requestOrigin && { Origin: requestOrigin }),
      ...(cookie && { Cookie: cookie })
    }
  });
}

test('private objects cannot be read before password access is granted', async() => {
  let reads = 0;
  const env = {
    ...authEnv,
    PROTECTED_CONTENT: {
      async get() {
        reads += 1;
        return { body: new Blob(['private details']).stream() };
      }
    }
  };

  assert.equal((await onRequestGet({ request: request(), env, params: { path } })).status, 401);
  assert.equal((await onRequestGet({ request: request(''), env, params: { path } })).status, 401);
  assert.equal((await onRequestGet({ request: request('https://other.example'), env, params: { path } })).status, 403);
  assert.equal(reads, 0);
  assert.equal((await onRequestGet({ request: request(), env: authEnv, params: { path } })).status, 503);
  assert.equal(onRequestOptions({ request: request(), env, params: { path } }).status, 204);
});

test('one valid session reads private JSON and assets from R2', async() => {
  const keys: string[] = [];
  const env = {
    ...authEnv,
    PROTECTED_CONTENT: {
      async get(key: string) {
        keys.push(key);
        return key === 'projects/rebalance/project.json'
          ? { body: new Blob(['{"private":true}']).stream(), httpMetadata: { contentType: 'application/json' } }
          : null;
      }
    }
  };
  const cookie = `__Host-portfolio_access=${await createSession(authEnv)}`;

  const found = await onRequestGet({ request: request(origin, cookie), env, params: { path } });
  assert.equal(found.status, 200);
  assert.equal(await found.text(), '{"private":true}');
  assert.equal(found.headers.get('Content-Type'), 'application/json');
  assert.equal(found.headers.get('Cache-Control'), 'no-store');
  assert.equal(found.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.deepEqual(keys, ['projects/rebalance/project.json']);

  const image = await onRequestGet({ request: request('', cookie), env, params: { path } });
  assert.equal(image.status, 200);
  assert.deepEqual(keys, ['projects/rebalance/project.json', 'projects/rebalance/project.json']);

  assert.equal((await onRequestGet({ request: request(origin, cookie), env, params: { path: ['missing.webp'] } })).status, 404);
  assert.equal((await onRequestGet({ request: request(origin, cookie), env, params: { path: ['..', 'private'] } })).status, 400);
  assert.deepEqual(keys, ['projects/rebalance/project.json', 'projects/rebalance/project.json', 'missing.webp']);
});
