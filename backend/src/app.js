
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

// Import routes
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');
const eventRoutes = require('./routes/event.routes');
const bookingRoutes = require('./routes/booking.routes');
const contactRoutes = require('./routes/contact.routes');

// Import error middlewares
const {
  notFound,
  errorHandler
} = require('./middlewares/error.middleware');

// Directory paths
const FRONTEND_DIR = path.join(__dirname, '..', '..', 'frontend');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

// Initialize Express application
const app = express();

app.disable('x-powered-by');

// Security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        // Allow event images from external websites
        'img-src': ["'self'", 'data:', 'https:', 'http:'],

        // Support HTTP localhost
        'upgrade-insecure-requests': null,
      },
    },
  })
);

// CORS configuration
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (allowedOrigins.length) {
  app.use('/api', cors({ origin: allowedOrigins }));
}

// Parse JSON requests
app.use(express.json({ limit: '100kb' }));

// Rate limiting configuration
const limiterOptions = (limit, message) => ({
  windowMs: 15 * 60 * 1000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message,
  },
});

// General API rate limit
app.use(
  '/api',
  rateLimit(
    limiterOptions(
      600,
      'Too many requests. Please slow down and try again shortly.'
    )
  )
);

// Authentication rate limit
app.use(
  '/api/auth',
  rateLimit(
    limiterOptions(
      40,
      'Too many login attempts. Please try again in a few minutes.'
    )
  )
);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'ok',
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);

// Limit contact submissions without blocking admin message reads or updates.
app.post(
  '/api/contact',
  rateLimit(
    limiterOptions(
      5,
      'Too many messages. Please try again later.'
    )
  )
);

app.use('/api/contact', contactRoutes);

// API 404 handler
app.use('/api', notFound);

// Serve uploaded files
app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    dotfiles: 'deny',
    index: false,
    maxAge: '1d',
  })
);

// Serve frontend files
app.use(
  express.static(FRONTEND_DIR, {
    extensions: ['html'],
  })
);

// Frontend 404 handler
app.use((req, res) => {
  res.status(404).sendFile(
    path.join(FRONTEND_DIR, '404.html')
  );
});

// Global error handler
app.use(errorHandler);

module.exports = app;
