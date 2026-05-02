const express = require('express');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const db = require('./config/db.config');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const collegeRoutes = require('./routes/college.routes');
const studentRoutes = require('./routes/student.routes');
const masterRoutes = require('./routes/master.routes');
const paymentRoutes = require('./routes/payment.routes');
const { ccavCallback } = require('./controllers/payment.controller');

const app = express();

// --- Security & Parsing ---
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// --- CCAvenue Callback (Bypass CORS) ---
// Defining this route BEFORE any CORS or other global middleware ensures it bypasses those checks.
// This is a direct POST redirect from the gateway, not a cross-origin AJAX request.
app.post('/api/payment/ccav-callback', ccavCallback);

// --- CORS Configuration ---
// In production, Nginx proxies /api to the backend on the same origin,
// so most requests will have no `origin` header (same-origin).
// We whitelist known origins for any direct/cross-origin access.
const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'http://112.133.214.68',
  'http://36.255.14.162',
  'http://100.110.59.91',
  'http://tnpoly.in',
  'https://tnpoly.in',
  'http://www.tnpoly.in',
  'https://www.tnpoly.in',
  'https://secure.ccavenue.com',
  'https://test.ccavenue.com',
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow same-origin/server-to-server (no origin)
    if (!origin) return callback(null, true);
    // Allow localhost (dev)
    if (/^http:\/\/localhost:\d+$/.test(origin)) return callback(null, true);
    // Allow whitelist
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    // Otherwise, disable CORS (don't throw error)
    callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// --- Security Headers ---
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Allow framing for the quick links portal (local dev and production)
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self' http://localhost:5173 http://localhost:5174 http://tnpoly.in https://tnpoly.in");
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// --- Health Check (for Docker healthcheck) ---
app.get('/health', async (_req, res) => {
  try {
    const conn = await db.getConnection();
    conn.release();
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

// Static file serving for student uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/college', collegeRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/master', masterRoutes);
app.use('/api/payment', paymentRoutes);

app.get('/', (_req, res) => res.send('DOTE Admission Portal API is running...'));

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Something went wrong' });
});

module.exports = app;
