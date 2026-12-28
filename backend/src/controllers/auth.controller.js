const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const { validateRegister, validateLogin } = require('../utils/validators');

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const signToken = (user) =>
  jwt.sign({ sub: String(user.id), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const sendAuth = (res, status, user) => res.status(status).json({ success: true, data: { token: signToken(user), user } });

exports.register = asyncHandler(async (req, res) => {
  const { errors, values } = validateRegister(req.body);
  if (Object.keys(errors).length) throw new AppError('Please fix the highlighted fields.', 400, errors);

  if (await User.findByEmail(values.email)) {
    throw new AppError('An account with this email already exists.', 409, { email: 'This email is already registered.' });
  }

  const passwordHash = await bcrypt.hash(values.password, 10);
  const user = await User.create({ name: values.name, email: values.email, passwordHash });
  sendAuth(res, 201, user);
});

exports.login = asyncHandler(async (req, res) => {
  const { errors, values } = validateLogin(req.body);
  if (Object.keys(errors).length) throw new AppError('Please fix the highlighted fields.', 400, errors);

  const record = await User.findByEmail(values.email);
  const matches = await bcrypt.compare(values.password, record ? record.password_hash : DUMMY_HASH);
  if (!record || !matches) throw new AppError('Incorrect email or password.', 401);

  const { password_hash: _omit, ...user } = record;
  sendAuth(res, 200, user);
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});
