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

// ============================================================
// 1. CORS CONFIGURATION (defined first, used by routes below)
// ============================================================

// Origins allowed to make cross-origin requests to this API
const ALLOWED_ORIGINS = [
  'http://tnpoly.in',
  'https://tnpoly.in',
  'http://www.tnpoly.in',
  'https://www.tnpoly.in',
  'https://secure.ccavenue.com',
  'https://test.ccavenue.com',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'http://112.133.214.68',
  'http://36.255.14.162',
  'http://100.110.59.91'
];

// Used globally: only allow whitelisted origins
const corsWhitelist = cors({
  origin: function (origin, callback) {
    // Allow same-origin / server-to-server calls (no Origin header)
    if (!origin) return callback(null, true);
    // Allow any localhost port in development
    if (/^http:\/\/localhost:\d+$/.test(origin)) return callback(null, true);
    // Allow ngrok tunnels automatically (for local CCAvenue testing)
    if (/^https:\/\/[a-z0-9-]+\.ngrok(-free)?\.app$/.test(origin)) return callback(null, true);
    // Allow whitelisted production origins
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    // Block everything else (no CORS headers added, request still processed)
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
});

// Used only on the CCAvenue callback: allow any origin.
// CCAvenue POSTs back from their own domain (e.g. secure.ccavenue.com) after payment.
// This is a browser-initiated form POST (not an AJAX request), so allowing all origins
// is safe here — the payload is cryptographically validated via the working key.
const corsAllowAll = cors({
  origin: (origin, cb) => cb(null, true),
  credentials: true,
});

// ============================================================
// 2. GLOBAL MIDDLEWARE (body parsing, cookies, CORS, headers)
// ============================================================

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());
// Apply corsWhitelist globally, but SKIP it for the CCAvenue callback.
// The callback route uses corsAllowAll (applied directly on the route below).
app.use((req, res, next) => {
  if (req.path === '/api/payment/ccav-callback' || req.path === '/api/payment/ccav-callback/') return next();
  corsWhitelist(req, res, next);
});

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "frame-ancestors 'self' http://tnpoly.in https://tnpoly.in http://localhost:5173 http://localhost:5174");
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ============================================================
// 3. ROUTES
// ============================================================

// Health check (Docker)
app.get('/health', async (_req, res) => {
  try {
    const conn = await db.getConnection();
    conn.release();
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

// Static uploads
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// CCAvenue payment callback — overrides global CORS with corsAllowAll for this route only
app.post('/api/payment/ccav-callback', corsAllowAll, ccavCallback);

// All other API routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/college', collegeRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/master', masterRoutes);
app.use('/api/payment', paymentRoutes);

// ============================================================
// SERVE REACT FRONTEND (built dist folder)
// Express serves the compiled React app for all non-API routes.
// This makes BACKEND_URL = FRONTEND_URL = same origin → no CORS issues.
// For local testing: build the client first (cd client && npm run build)
// The dist folder is expected at: ../client/dist
// ============================================================
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');

if (require('fs').existsSync(clientDistPath)) {
  // Serve static assets (JS, CSS, images)
  app.use(express.static(clientDistPath));

  // SPA fallback — all non-API routes return index.html (React Router handles routing)
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });

  console.log(`📦 Serving React client from: ${clientDistPath}`);
} else {
  // dist not built yet — show API-only message
  app.get('/', (_req, res) => res.send('DOTE API running. Build client: cd client && npm run build'));
  console.warn(`⚠️  Client dist not found at ${clientDistPath}. Run: cd client && npm run build`);
}

// ============================================================
// 4. GLOBAL ERROR HANDLER
// ============================================================
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(500).json({ message: err.message || 'Something went wrong' });
});

module.exports = app;
