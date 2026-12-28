const AppError = require('../utils/appError');

const notFound = (req, res, next) => next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message;

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    status = 413;
    message = 'Image files must be 3 MB or smaller.';
  } else if (['LIMIT_FILE_COUNT', 'LIMIT_UNEXPECTED_FILE', 'LIMIT_FIELD_COUNT', 'LIMIT_PART_COUNT', 'LIMIT_FIELD_VALUE'].includes(err.code)) {
    status = 400;
    message = 'Upload one image file at a time.';
  } else if (err.code === '23505') {
    status = 409;
    message = 'That record already exists.';
  } else if (err.code === '22P02') {
    status = 400;
    message = 'One of the values you sent is not valid.';
  }

  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong on our side. Please try again.';
  }

  res.status(status).json({ success: false, message, ...(err.errors ? { errors: err.errors } : {}) });
};

module.exports = { notFound, errorHandler };
