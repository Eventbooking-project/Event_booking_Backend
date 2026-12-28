const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');

test('contact admin requests do not consume the message submission limit', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  for (let i = 0; i < 6; i += 1) {
    const response = await fetch(`http://127.0.0.1:${port}/api/contact`);
    assert.equal(response.status, 401);
  }
});
