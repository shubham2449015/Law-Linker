const path = require('path');
const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');
const { connectDatabase, getDatabaseStatus } = require('./config/db');
const { requireDatabase, ensureBodyObject } = require('./middleware/dbMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

// Routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const lawyerRoutes = require('./routes/lawyerRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const criminalRoutes = require('./routes/criminalRoutes');
const contactRoutes = require('./routes/contactRoutes');

// Load environment variables from backend/.env
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT) || 5001;
const NODE_ENV = process.env.NODE_ENV || 'development';
const MONGODB_URI = (process.env.MONGODB_URI || '').trim();

// --- Basic security headers (zero extra dependencies) ---
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// --- CORS configuration ---
const defaultOrigins = [
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://localhost:5500',
  'http://127.0.0.1:5500',
];

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : defaultOrigins;

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// --- Body parsing middleware ---
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(ensureBodyObject);

// --- Health check endpoint (always reachable even when DB is down) ---
app.get('/api/health', (req, res) => {
  const database = getDatabaseStatus(MONGODB_URI);
  const overallStatus =
    database.configured && database.status !== 'connected' ? 'degraded' : 'ok';

  res.status(200).json({
    status: overallStatus,
    service: 'law-linker-backend',
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database,
  });
});

// --- Database-backed API routes (fail fast with 503 when disconnected) ---
app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/users', requireDatabase, userRoutes);
app.use('/api/lawyers', requireDatabase, lawyerRoutes);
app.use('/api/appointments', requireDatabase, appointmentRoutes);
app.use('/api/payments', requireDatabase, paymentRoutes);
app.use('/api/criminals', requireDatabase, criminalRoutes);
app.use('/api/contact', requireDatabase, contactRoutes);

// --- Root info route ---
app.get('/', (req, res) => {
  res.json({
    service: 'Law-Linker API',
    status: 'running',
    health: '/api/health',
  });
});

// --- 404 & centralized error handling ---
app.use('/api', notFound);
app.use(errorHandler);

// --- Start server ---
const server = app.listen(PORT, (err) => {
  if (err) {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use. Stop the other process or set a different PORT in backend/.env.`
      );
      process.exit(1);
    }
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
  console.log(`Law-Linker backend running at http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  connectDatabase(MONGODB_URI);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Stop the other process or set a different PORT in backend/.env.`
    );
    process.exit(1);
  }
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
