import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import limiter from '../limiter/index.js';
import { onRequest } from '../functions/api/words.js';

test('static policy allows local assets and denies framing and inline scripts', async () => {
  const rules = await readFile(new URL('../_headers', import.meta.url), 'utf8');
  assert.match(rules, /^\/\*\n/);
  const csp = rules.match(/Content-Security-Policy: (.+)/)[1].split('; ');
  for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'",
    "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'"]) {
    assert.ok(csp.includes(directive), directive);
  }
  assert.match(rules, /X-Content-Type-Options: nosniff/);
});

function checkHeaders(response) {
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(response.headers.has('access-control-allow-origin'), false);
}

test('the public feed uses one shared snapshot and only accepts GET and HEAD', async t => {
  const store = new Map();
  globalThis.caches = { default: {
    match: key => store.get(key.url)?.clone(),
    put: async (key, response) => store.set(key.url, response)
  } };
  t.after(() => { delete globalThis.caches; });
  let queries = 0;
  const DB = {
    prepare(sql) {
      assert.equal(sql, 'SELECT word, sound, type, meaning, scenes FROM vocabulary ORDER BY id');
      queries++;
      return { all: async () => ({ results: [{ word: 'Example', scenes: '[]' }] }) };
    }
  };
  const url = 'https://example.test/api/words';
  let allowed = true;
  const checks = [];
  const LIMITER = {
    fetch: (target, options) => limiter.fetch(new Request(target, options), {
      VOCABULARY: { limit: async ({ key }) => {
        checks.push(key);
        return { success: allowed };
      } }
    })
  };
  const call = (method, query = '') => onRequest({
    env: { DB, LIMITER },
    request: new Request(url + query, { method, headers: {
      'CF-Connecting-IP': '192.0.2.1', 'X-Visitor-IP': '192.0.2.2'
    } }),
    waitUntil() {}
  });

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const response = await call(method);
    checkHeaders(response);
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.equal(queries, 0);
  assert.equal(checks.length, 0);
  for (const method of ['GET', 'HEAD', 'GET']) {
    const response = await call(method, '?view=' + method);
    checkHeaders(response);
    assert.equal(response.status, 200);
    if (method === 'HEAD') assert.equal(response.body, null);
    else assert.deepEqual(await response.json(), [{ word: 'Example', scenes: [] }]);
  }
  assert.equal(queries, 1);
  assert.deepEqual([...store.keys()], [url]);
  assert.deepEqual(checks, Array(3).fill('192.0.2.1'));
  allowed = false;
  for (const method of ['GET', 'HEAD']) {
    const response = await call(method);
    checkHeaders(response);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '60');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    if (method === 'HEAD') assert.equal(response.body, null);
  }
  assert.equal(queries, 1);
  allowed = true;

  store.clear();
  assert.equal((await call('HEAD')).body, null);
  assert.deepEqual(await (await call('GET')).json(), [{ word: 'Example', scenes: [] }]);
  assert.equal(queries, 2);

  store.clear();
  t.mock.method(console, 'error', () => {});
  LIMITER.fetch = async () => { throw new Error('service failure'); };
  assert.equal((await call('GET')).status, 503);
  assert.equal(queries, 2);
  LIMITER.fetch = async () => new Response(null, { status: 204 });
  DB.prepare = () => { throw new Error('test database detail'); };
  const failure = await call('GET');
  checkHeaders(failure);
  assert.equal(failure.status, 503);
  assert.equal(failure.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(await failure.text(), /test database detail/);
  assert.equal(store.size, 0);
});
