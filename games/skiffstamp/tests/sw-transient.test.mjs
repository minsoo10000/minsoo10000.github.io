import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const scope = 'https://example.test/games/skiffstamp/';
function response(status, type = 'basic', contentType = 'text/html; charset=utf-8') {
  return { status, type, ok: status >= 200 && status < 300,
    headers: { get: name => name.toLowerCase() === 'content-type' ? contentType : null },
    clone() { return response(status, type, contentType); } };
}
async function run(options = {}) {
  const req = { url: options.url || scope + 'index.html?lang=en', method: options.method || 'GET', mode: options.mode || 'navigate' };
  const handlers = {}, matches = [], puts = [];
  const cache = { async match(key) {
    const url = typeof key === 'string' ? key : key.url; matches.push(url);
    if (options.cacheThrows) throw Error('cache unavailable');
    return url === (options.cachedURL || req.url) ? options.cached : undefined;
  }, async put(key, value) { puts.push({ key: typeof key === 'string' ? key : key.url, value }); } };
  vm.runInNewContext(source, { self: { location: new URL(scope + 'sw.js'), addEventListener: (kind, fn) => { handlers[kind] = fn; } },
    URL, Promise, Error, setTimeout: () => 0, caches: { open: async () => cache },
    fetch: async () => { if (options.offline) throw Error('offline'); return options.network; } });
  let result; handlers.fetch({ request: req, respondWith(value) { result = value; } });
  return { result: await result, matches, puts };
}
test('Skiffstamp registers its own scoped service worker', () => {
  assert.match(fs.readFileSync(new URL('../home.js', import.meta.url), 'utf8'), /serviceWorker\.register\(['"]\.\/sw\.js/);
});
test('navigation 500–599 returns only exact healthy cached HTML without overwriting it', async () => {
  for (const status of [500, 502, 503, 504, 599]) {
    const cached = response(200), out = await run({ network: response(status), cached });
    assert.equal(out.result, cached); assert.deepEqual(out.matches, [scope + 'index.html?lang=en']); assert.equal(out.puts.length, 0);
  }
});
test('success and non-5xx preserve their actual server response; navigation caches exact query', async () => {
  for (const status of [200, 204, 301, 400, 401, 403, 404, 429]) {
    const network = response(status), out = await run({ network, cached: response(200) });
    assert.equal(out.result, network); assert.equal(out.matches.length, 0);
    assert.equal(out.puts.length, network.ok ? 1 : 0);
    if (network.ok) assert.equal(out.puts[0].key, scope + 'index.html?lang=en');
  }
});
test('uncached, mismatched query/path/origin, unhealthy, non-HTML or unavailable cache never masks 503', async () => {
  const network = response(503);
  for (const cached of [undefined, response(503), response(404), response(0, 'opaque'), response(200, 'cors'), response(204), response(206), response(200, 'basic', 'application/json')]) {
    assert.equal((await run({ network, cached })).result, network);
  }
  for (const cachedURL of [scope + 'index.html', scope + 'index.html?lang=ko', scope, 'https://other.test/games/skiffstamp/index.html?lang=en']) {
    assert.equal((await run({ network, cached: response(200), cachedURL })).result, network);
  }
  assert.equal((await run({ network, cached: response(200), cacheThrows: true })).result, network);
});
test('non-navigation asset behavior, out-of-scope bypass and legacy offline fallback remain unchanged', async () => {
  const network = response(503), out = await run({ network, cached: response(200), url: scope + 'home.js?v=1', mode: 'cors' });
  assert.equal(out.result, network); assert.equal(out.matches.length, 0);
  const asset = await run({ network: response(200), url: scope + 'home.js?v=1', mode: 'cors' });
  assert.equal(asset.puts[0].key, scope + 'home.js');
  for (const options of [{ url: scope + 'unknown.html' }, { url: 'https://other.test/games/skiffstamp/index.html' }, { method: 'POST' }]) {
    assert.equal((await run({ network, ...options })).result, undefined);
  }
  const cached = response(200), offline = await run({ offline: true, cached, cachedURL: scope + 'index.html' });
  assert.equal(offline.result, cached);
});
