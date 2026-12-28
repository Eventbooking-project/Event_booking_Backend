const Booking = require('../models/booking.model');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { validateBooking } = require('../utils/validators');
const QRCode = require('qrcode');

exports.create = asyncHandler(async (req, res) => {
  const { errors, values } = validateBooking(req.body);
  if (Object.keys(errors).length) throw new AppError('Please check your booking details.', 400, errors);

  const booking = await Booking.create({ userId: req.user.id, eventId: values.eventId, quantity: values.quantity });
  res.status(201).json({ success: true, data: booking });
});

exports.qr = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new AppError('Booking not found.', 404);

  const url = req.body && typeof req.body.url === 'string' ? req.body.url.trim() : '';
  let receiptUrl;
  try {
    receiptUrl = new URL(url);
  } catch {
    throw new AppError('Please provide a valid receipt URL.', 400);
  }
  if (!['http:', 'https:'].includes(receiptUrl.protocol) || !receiptUrl.hash.startsWith('#receipt=') || url.length > 3000) {
    throw new AppError('Please provide a valid receipt URL.', 400);
  }
  const origin = req.get('origin');
  if (origin) {
    let requestOrigin;
    try {
      requestOrigin = new URL(origin).origin;
    } catch {
      throw new AppError('Receipt URLs must use this website’s origin.', 400);
    }
    if (requestOrigin !== receiptUrl.origin) {
      throw new AppError('Receipt URLs must use this website’s origin.', 400);
    }
  }
  if (!(await Booking.existsForUser({ id, userId: req.user.id }))) {
    throw new AppError('Booking not found.', 404);
  }

  const qrCode = await QRCode.toDataURL(receiptUrl.href, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 320,
  });
  res.json({ success: true, data: { qr_code: qrCode } });
});

exports.mine = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await Booking.listByUser(req.user.id) });
});

exports.cancel = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new AppError('Booking not found.', 404);
  res.json({ success: true, data: await Booking.cancel({ id, userId: req.user.id }) });
});

exports.all = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await Booking.listAll() });
});
