
const path = require('path');
const fs = require('fs');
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
const FRONTEND_CANDIDATES = [
  path.join(__dirname, '..', '..', 'frontend'),
  path.join(__dirname, '..', '..', '..', 'Event_booking_Frontend', 'frontend'),
];
const FRONTEND_DIR = FRONTEND_CANDIDATES.find((directory) =>
  fs.existsSync(path.join(directory, 'index.html'))
) || FRONTEND_CANDIDATES[0];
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
const configuredOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const localDevOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['localhost', '127.0.0.1'].flatMap((host) =>
    ['5500', '5501', '5502', '5173', '4173', '8000', '8080']
      .map((port) => `http://${host}:${port}`)
  );
const allowedOrigins = configuredOrigins.length ? configuredOrigins : localDevOrigins;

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

// Health checks
const healthCheck = (req, res) => {
  res.json({
    success: true,
    status: 'ok',
  });
};
app.get('/api/health', healthCheck);
app.get('/health', healthCheck);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);

// Limit contact submissions without blocking admin message reads or updates.
const contactSubmissionLimit = process.env.NODE_ENV === 'production' ? 5 : 100;
app.post(
  '/api/contact',
  rateLimit(
    limiterOptions(
      contactSubmissionLimit,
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
