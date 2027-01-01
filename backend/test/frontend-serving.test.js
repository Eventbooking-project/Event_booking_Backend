const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsTestOrigin = configuredOrigins[0]
  || (process.env.NODE_ENV === 'production' ? null : 'http://localhost:5500');

test('backend exposes health checks under both supported paths', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  for (const path of ['/api/health', '/health']) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { success: true, status: 'ok' });
  }
});

test('backend serves the sibling frontend at its site root', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  assert.match(await response.text(), /js\/api\.js/);

  const adminResponse = await fetch(`http://127.0.0.1:${port}/admin.html`);
  assert.equal(adminResponse.status, 200);
  assert.match(adminResponse.headers.get('content-type'), /text\/html/);
});

test('backend allows the configured frontend origin', {
  skip: !corsTestOrigin,
}, async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
    method: 'OPTIONS',
    headers: {
      Origin: corsTestOrigin,
      'Access-Control-Request-Method': 'GET',
    },
  });
  assert.equal(response.headers.get('access-control-allow-origin'), corsTestOrigin);
});
