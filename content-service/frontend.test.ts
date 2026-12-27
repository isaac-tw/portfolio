import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  grantProtectedAccess, hasProtectedAccess, loadProtectedDetails
} from '../src/utils/contentService.ts';

const origin = 'https://content.isaac-tw.dev';

test('the browser sends cookies for access and private content without putting the password in a URL', async(t) => {
  const calls: { url: string; options?: RequestInit }[] = [];
  t.mock.method(globalThis, 'fetch', async(input: RequestInfo | URL, options?: RequestInit) => {
    calls.push({ url: String(input), options });
    if (calls.length === 1) return Response.json({ hasAccess: false });
    if (calls.length === 2) return new Response(null, { status: 204 });
    return Response.json({ details: [[{ format: 'quote', file: 'Private work' }]] });
  });

  assert.equal(await hasProtectedAccess(origin), false);
  assert.equal(await grantProtectedAccess(origin, 'shared-secret'), true);
  assert.deepEqual(await loadProtectedDetails(origin, 'rebalance'), [[{ format: 'quote', file: 'Private work' }]]);

  assert.deepEqual(calls.map(call => call.url), [
    `${origin}/api/access`,
    `${origin}/api/access`,
    `${origin}/api/content/projects/rebalance/project.json`
  ]);
  assert.ok(calls.every(call => call.options?.credentials === 'include'));
  assert.equal(calls[1].options?.body, JSON.stringify({ password: 'shared-secret' }));
});

test('private details are never treated as available after an expired session or invalid response', async(t) => {
  t.mock.method(globalThis, 'fetch', async() => new Response(null, { status: 401 }));
  assert.equal(await loadProtectedDetails(origin, 'rebalance'), null);
  t.mock.restoreAll();

  t.mock.method(globalThis, 'fetch', async() => Response.json({ details: 'invalid' }));
  await assert.rejects(loadProtectedDetails(origin, 'rebalance'), /Invalid project details/);
  t.mock.restoreAll();

  t.mock.method(globalThis, 'fetch', async() => Response.json({ details: [[null]] }));
  await assert.rejects(loadProtectedDetails(origin, 'rebalance'), /Invalid project details/);
});
