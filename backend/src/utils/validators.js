const { CATEGORIES, CONTACT_SUBJECTS, MAX_TICKETS_PER_BOOKING } = require('./constants');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

function validateRegister(body = {}) {
  const errors = {};
  const name = str(body.name);
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 100) errors.name = 'Please enter your name (2–100 characters).';
  if (!EMAIL_RE.test(email) || email.length > 255) errors.email = 'Please enter a valid email address.';
  if (password.length < 8 || password.length > 72) {
    errors.password = 'Password must be 8–72 characters.';
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must include at least one letter and one number.';
  }
  return { errors, values: { name, email, password } };
}

function validateLogin(body = {}) {
  const errors = {};
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address.';
  if (!password) errors.password = 'Please enter your password.';
  return { errors, values: { email, password } };
}

function validateEvent(body = {}, { requireFuture = false } = {}) {
  const errors = {};
  const title = str(body.title);
  const description = str(body.description);
  const category = str(body.category);
  const location = str(body.location);
  const imageUrl = str(body.image_url);
  const isFeatured = body.is_featured === true || body.is_featured === 'true';
  const date = new Date(body.event_date);
  const priceRaw = body.price;
  const price = Number(priceRaw);
  const capacity = Number(body.capacity);

  if (title.length < 3 || title.length > 150) errors.title = 'Title must be 3–150 characters.';
  if (description.length > 5000) errors.description = 'Description must be 5000 characters or fewer.';
  if (!CATEGORIES.includes(category)) errors.category = 'Please choose a category.';
  if (location.length < 2 || location.length > 200) errors.location = 'Location must be 2–200 characters.';

  if (!body.event_date || Number.isNaN(date.getTime())) {
    errors.event_date = 'Please choose a valid date and time.';
  } else if (requireFuture && date <= new Date()) {
    errors.event_date = 'The event date must be in the future.';
  }

  if (priceRaw === '' || priceRaw === null || priceRaw === undefined || !Number.isFinite(price) || price < 0 || price > 100000) {
    errors.price = 'Enter a price between 0 and 100,000 (use 0 for free events).';
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000) {
    errors.capacity = 'Capacity must be a whole number between 1 and 100,000.';
  }

  if (body.is_featured !== undefined && ![true, false, 'true', 'false'].includes(body.is_featured)) {
    errors.is_featured = 'Choose whether this event is featured.';
  }

  if (imageUrl) {
    try {
      if (!/^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp)$/i.test(imageUrl)) {
        const u = new URL(imageUrl);
        if (!['http:', 'https:'].includes(u.protocol)) throw new Error('bad protocol');
      }
    } catch {
      errors.image_url = 'Image must be a valid http(s) link or an uploaded event image.';
    }
  }

  return {
    errors,
    values: {
      title,
      description,
      category,
      location,
      event_date: Number.isNaN(date.getTime()) ? null : date.toISOString(),
      price: Math.round(price * 100) / 100,
      capacity,
      image_url: imageUrl || null,
      is_featured: isFeatured,
    },
  };
}

function validateContact(body = {}) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};
  const clean = (value) => str(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .replace(/<[^>]*>/g, '')
    .trim();
  const name = clean(input.name);
  const email = clean(input.email).toLowerCase();
  const subject = clean(input.subject);
  const message = clean(input.message);

  if (name.length < 2 || name.length > 100) errors.name = 'Name must be 2–100 characters.';
  if (!EMAIL_RE.test(email) || email.length > 255) errors.email = 'Please enter a valid email address.';
  if (!CONTACT_SUBJECTS.includes(subject)) errors.subject = 'Please choose a valid subject.';
  if (message.length < 10 || message.length > 5000) errors.message = 'Message must be 10–5000 characters.';
  if (str(input.website) || str(input.contact_check)) errors.website = 'Please leave this field empty.';

  return { errors, values: { name, email, subject, message } };
}

function validateBooking(body = {}) {
  const errors = {};
  const eventId = Number(body.eventId);
  const quantity = Number(body.quantity);
  if (!Number.isInteger(eventId) || eventId < 1) errors.eventId = 'Please choose an event.';
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_BOOKING) {
    errors.quantity = `You can book 1–${MAX_TICKETS_PER_BOOKING} tickets at a time.`;
  }
  return { errors, values: { eventId, quantity } };
}

module.exports = { validateRegister, validateLogin, validateEvent, validateBooking, validateContact };
