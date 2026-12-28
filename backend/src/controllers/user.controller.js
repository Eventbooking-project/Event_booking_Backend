const User = require('../models/user.model');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError('User not found.', 404);
  return id;
};

exports.list = asyncHandler(async (req, res) => {
  const users = await User.list();
  res.json({ success: true, data: users });
});

exports.get = asyncHandler(async (req, res) => {
  const user = await User.findById(parseId(req.params.id));
  if (!user) throw new AppError('User not found.', 404);
  res.json({ success: true, data: user });
});

exports.update = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const errors = {};
  if (!name || name.length > 100) errors.name = 'Name is required and must be 100 characters or fewer.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) errors.email = 'Enter a valid email address.';
  if (Object.keys(errors).length) throw new AppError('Please fix the highlighted fields.', 400, errors);
  const user = await User.updateProfile(id, { name, email });
  if (!user) throw new AppError('User not found.', 404);
  res.json({ success: true, data: user });
});

exports.remove = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === req.user.id) throw new AppError('You cannot delete your own account from this endpoint.', 400);
  if (!(await User.remove(id))) throw new AppError('User not found.', 404);
  res.json({ success: true, message: 'User deleted.' });
});



