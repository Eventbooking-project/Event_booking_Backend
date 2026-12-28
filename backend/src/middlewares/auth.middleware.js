const jwt = require('jsonwebtoken');
const AppError = require('../utils/appError');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/user.model');

/** Requires a valid "Authorization: Bearer <token>" header and loads the user into req.user. */
const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('Please log in to continue.', 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Your session has expired. Please log in again.', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new AppError('Account not found. Please log in again.', 401);

  req.user = user;
  next();
});

const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return next(new AppError('You do not have permission to do that.', 403));
};

module.exports = { authenticate, requireAdmin };
