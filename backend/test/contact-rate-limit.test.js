const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

async function startServer(t) {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('contact admin requests do not consume the message submission limit', async (t) => {
  const baseUrl = await startServer(t);
  for (let i = 0; i < 6; i += 1) {
    const response = await fetch(`${baseUrl}/api/contact`);
    assert.equal(response.status, 401);
  }
});

test('contact endpoint returns field validation errors when fields are missing', async (t) => {
  const baseUrl = await startServer(t);
  const response = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.success, false);
  assert.equal(result.message, 'Please check your message details.');
  assert.deepEqual(Object.keys(result.errors).sort(), ['email', 'message', 'name', 'subject']);
});

test('local contact form retries are not blocked by the production submission cap', {
  skip: process.env.NODE_ENV === 'production',
}, async (t) => {
  const baseUrl = await startServer(t);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(response.status, 400);
  }
});
