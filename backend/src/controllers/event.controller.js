const Event = require('../models/event.model');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { validateEvent } = require('../utils/validators');
const { CATEGORIES } = require('../utils/constants');
const EventImage = require('../middlewares/event-image.middleware');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError('Event not found.', 404);
  return id;
};

const assertValid = ({ errors, values }) => {
  if (Object.keys(errors).length) throw new AppError('Please fix the highlighted fields.', 400, errors);
  return values;
};

const parseFilters = (query) => {
  const errors = {};
  const date = (key) => {
    const value = query[key];
    if (value === undefined || value === '') return undefined;
    const parsed = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00.000Z`)
      : null;
    if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      errors[key] = 'Use a valid date in YYYY-MM-DD format.';
      return undefined;
    }
    return value;
  };
  const price = (key) => {
    const value = query[key];
    if (value === undefined || value === '') return undefined;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 100000) {
      errors[key] = 'Price must be between 0 and 100,000.';
      return undefined;
    }
    return number;
  };

  const dateFrom = date('dateFrom');
  const dateTo = date('dateTo');
  const minPrice = price('minPrice');
  const maxPrice = price('maxPrice');
  if (dateFrom && dateTo && dateFrom > dateTo) errors.dateTo = 'End date must be on or after start date.';
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    errors.maxPrice = 'Maximum price must be greater than or equal to minimum price.';
  }

  const freeRaw = query.free;
  if (freeRaw !== undefined && !['true', 'false'].includes(freeRaw)) errors.free = 'Free must be true or false.';
  const location = typeof query.location === 'string' ? query.location.trim() : '';
  if (query.location !== undefined && typeof query.location !== 'string') errors.location = 'Location must be text.';
  if (location.length > 100) errors.location = 'Location must be 100 characters or fewer.';

  if (Object.keys(errors).length) throw new AppError('Please check the event filters.', 400, errors);
  return {
    dateFrom,
    dateTo,
    minPrice,
    maxPrice,
    location,
    free: freeRaw === 'true',
  };
};

exports.list = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 9));
  const search = String(req.query.search || '').trim().slice(0, 100);
  const category = String(req.query.category || '');
  if (category && !CATEGORIES.includes(category)) {
    throw new AppError('Please choose a valid event category.', 400, { category: 'Please choose a valid category.' });
  }
  const sort = String(req.query.sort || 'date_asc');
  if (!['date_asc', 'date_desc', 'price_asc', 'price_desc'].includes(sort)) {
    throw new AppError('Please choose a valid sort order.', 400, { sort: 'Please choose a valid sort order.' });
  }
  const filters = parseFilters(req.query);

  const { events, total } = await Event.search({ search, category, sort, page, limit, ...filters });
  res.json({
    success: true,
    data: events,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

exports.categories = (req, res) => res.json({ success: true, data: CATEGORIES });
exports.explore = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await Event.explore() });
});

exports.get = asyncHandler(async (req, res) => {
  const event = await Event.findById(parseId(req.params.id));
  if (!event) throw new AppError('Event not found.', 404);
  const similar = await Event.findSimilar(event.id, event.category);
  res.json({ success: true, data: { ...event, similar_events: similar } });
});

exports.manageAll = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await Event.listAll() });
});

exports.create = asyncHandler(async (req, res) => {
  const values = assertValid(validateEvent({
    ...req.body,
    image_url: req.file ? '' : req.body.image_url,
  }, { requireFuture: true }));
  let uploaded;
  try {
    if (req.file) {
      uploaded = await EventImage.store(req.file);
      values.image_url = uploaded.url;
    }
    const event = await Event.create(values, req.user.id);
    res.status(201).json({ success: true, data: event });
  } catch (err) {
    if (uploaded) await EventImage.remove(uploaded.path);
    throw err;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const values = assertValid(validateEvent({
    ...req.body,
    image_url: req.file ? '' : req.body.image_url,
  }));
  let uploaded;
  try {
    if (req.file) {
      uploaded = await EventImage.store(req.file);
      values.image_url = uploaded.url;
    }
    const event = await Event.update(id, values);
    if (!event) {
      const existing = await Event.findById(id);
      if (!existing) throw new AppError('Event not found.', 404);
      const booked = existing.capacity - existing.available_seats;
      throw new AppError(`Capacity cannot be lower than the ${booked} ticket(s) already booked.`, 409, {
        capacity: `Must be at least ${booked} (tickets already booked).`,
      });
    }
    res.json({ success: true, data: event });
  } catch (err) {
    if (uploaded) await EventImage.remove(uploaded.path);
    throw err;
  }
});

exports.remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  try {
    if (!(await Event.remove(id))) throw new AppError('Event not found.', 404);
  } catch (err) {
    if (err.code === '23503' || err.code === '23001') {
      throw new AppError('This event already has bookings, so it cannot be deleted.', 409);
    }
    throw err;
  }
  res.json({ success: true, message: 'Event deleted.' });
});

exports.parseFilters = parseFilters;
