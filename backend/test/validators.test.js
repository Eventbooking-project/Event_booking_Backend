const test = require('node:test');
const assert = require('node:assert/strict');
const { validateContact, validateEvent } = require('../src/utils/validators');
const { validateSignature } = require('../src/middlewares/event-image.middleware');
const { parseFilters } = require('../src/controllers/event.controller');

test('contact messages are normalized and markup is removed', () => {
  const { errors, values } = validateContact({
    name: '  Sam Reader  ',
    email: 'SAM@EXAMPLE.COM',
    subject: 'General question',
    message: '<b>Hello</b>\nPlease share more details.',
    contact_check: '',
  });

  assert.deepEqual(errors, {});
  assert.equal(values.name, 'Sam Reader');
  assert.equal(values.email, 'sam@example.com');
  assert.equal(values.message, 'Hello\nPlease share more details.');
});

test('contact honeypot submissions are rejected', () => {
  const { errors } = validateContact({
    name: 'Automated Visitor',
    email: 'bot@example.com',
    subject: 'General question',
    message: 'Please contact me about an event.',
    website: 'filled by bot',
  });

  assert.equal(errors.website, 'Please leave this field empty.');
});

test('contact validation handles a missing or null request body', () => {
  for (const body of [undefined, null]) {
    const { errors } = validateContact(body);
    assert.deepEqual(Object.keys(errors).sort(), ['email', 'message', 'name', 'subject']);
  }
});

test('contact form verification field rejects bot submissions', () => {
  const { errors } = validateContact({
    name: 'Automated Visitor',
    email: 'bot@example.com',
    subject: 'General question',
    message: 'Please contact me about an event.',
    contact_check: 'filled by autofill or bot',
  });

  assert.equal(errors.website, 'Please leave this field empty.');
});

test('event featured flag accepts booleans and uploaded image paths', () => {
  const { errors, values } = validateEvent({
    title: 'Community Music Night',
    description: 'Live performances from local artists.',
    category: 'Music',
    location: 'Riverside Hall',
    event_date: '2030-07-12T18:00:00.000Z',
    price: '12',
    capacity: '100',
    image_url: '/uploads/0123456789abcdef0123456789abcdef.webp',
    is_featured: 'true',
  });

  assert.deepEqual(errors, {});
  assert.equal(values.is_featured, true);
  assert.equal(values.image_url, '/uploads/0123456789abcdef0123456789abcdef.webp');
});

test('uploaded images must match a supported binary signature', () => {
  const invalidFile = {
    mimetype: 'image/png',
    buffer: Buffer.from('not actually a png'),
  };
  let receivedError;
  validateSignature({ file: invalidFile }, {}, (error) => { receivedError = error; });
  assert.equal(receivedError.statusCode, 400);

  let continued = false;
  validateSignature({ file: null }, {}, () => { continued = true; });
  assert.equal(continued, true);
});

test('event list filters validate date and price ranges', () => {
  assert.deepEqual(parseFilters({
    dateFrom: '2026-12-22',
    dateTo: '2026-12-29',
    minPrice: '0',
    maxPrice: '25',
    location: '  Park  ',
    free: 'false',
  }), {
    dateFrom: '2026-12-22',
    dateTo: '2026-12-29',
    minPrice: 0,
    maxPrice: 25,
    location: 'Park',
    free: false,
  });
  assert.throws(() => parseFilters({ dateFrom: '2026-02-31' }), (error) => error.statusCode === 400);
  assert.throws(() => parseFilters({ minPrice: '20', maxPrice: '10' }), (error) => error.statusCode === 400);
});
