const test = require('node:test');
const assert = require('node:assert/strict');
const Booking = require('../src/models/booking.model');
const controller = require('../src/controllers/booking.controller');

const originalExistsForUser = Booking.existsForUser;

test.after(() => {
  Booking.existsForUser = originalExistsForUser;
});

function callQr({ id = '42', userId = 7, url, origin = 'https://bookvent.example' }) {
  let response;
  let error;
  const req = {
    params: { id },
    body: { url },
    user: { id: userId },
    get: () => origin,
  };
  const res = { json: (body) => { response = body; } };
  return controller.qr(req, res, (caught) => { error = caught; })
    .then(() => ({ response, error }));
}

test('booking owner receives a QR image for a same-origin receipt URL', async () => {
  let checkedBooking;
  Booking.existsForUser = async (booking) => {
    checkedBooking = booking;
    return true;
  };

  const { response, error } = await callQr({
    url: 'https://bookvent.example/booking.html#receipt=eyJ2ZXJzaW9uIjoxfQ',
  });

  assert.equal(error, undefined);
  assert.deepEqual(checkedBooking, { id: 42, userId: 7 });
  assert.match(response.data.qr_code, /^data:image\/png;base64,/);
});

test('receipt QR rejects a URL from a different origin', async () => {
  let bookingChecked = false;
  Booking.existsForUser = async () => {
    bookingChecked = true;
    return true;
  };

  const { response, error } = await callQr({
    url: 'https://other.example/booking.html#receipt=eyJ2ZXJzaW9uIjoxfQ',
  });

  assert.equal(response, undefined);
  assert.equal(error.statusCode, 400);
  assert.equal(bookingChecked, false);
});

test('receipt QR is unavailable for another user’s booking', async () => {
  Booking.existsForUser = async () => false;

  const { response, error } = await callQr({
    url: 'https://bookvent.example/booking.html#receipt=eyJ2ZXJzaW9uIjoxfQ',
  });

  assert.equal(response, undefined);
  assert.equal(error.statusCode, 404);
});
