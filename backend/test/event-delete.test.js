const test = require('node:test');
const assert = require('node:assert/strict');
const Event = require('../src/models/event.model');
const controller = require('../src/controllers/event.controller');

const originalRemove = Event.remove;

test.after(() => {
  Event.remove = originalRemove;
});

for (const code of ['23001', '23503']) {
  test(`event deletion reports a conflict for PostgreSQL constraint ${code}`, async () => {
    Event.remove = async () => {
      const error = new Error('Foreign key constraint violation');
      error.code = code;
      throw error;
    };

    let responseError;
    await controller.remove(
      { params: { id: '42' } },
      { json: () => assert.fail('Deletion should not succeed') },
      (error) => { responseError = error; }
    );

    assert.equal(responseError.statusCode, 409);
    assert.equal(responseError.message, 'This event already has bookings, so it cannot be deleted.');
  });
}
