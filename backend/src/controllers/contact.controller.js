const Contact = require('../models/contact.model');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { validateContact } = require('../utils/validators');

exports.create = asyncHandler(async (req, res) => {
  const { errors, values } = validateContact(req.body);
  if (Object.keys(errors).length) {
    throw new AppError('Please check your message details.', 400, errors);
  }
  const message = await Contact.create(values);
  res.status(201).json({ success: true, data: { id: message.id, status: message.status }, message: 'Your message has been received.' });
});

exports.list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await Contact.list() });
});

exports.markRead = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new AppError('Message not found.', 404);
  const message = await Contact.markRead(id);
  if (!message) throw new AppError('Message not found.', 404);
  res.json({ success: true, data: message });
});
