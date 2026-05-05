// DOTE Admission Portal - Production Server (Auto-deploy active)
const app = require('./app');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 5000;

// Create uploads directories if they don't exist
const uploadDirs = [
  path.join(__dirname, 'uploads'),
  path.join(__dirname, 'uploads/student'),
  path.join(__dirname, 'uploads/student/photos'),
  path.join(__dirname, 'uploads/student/documents'),
];

uploadDirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`✓ Created directory: ${dir}`);
  }
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  console.log(`🌐 BACKEND_URL  : ${process.env.BACKEND_URL  || '(not set — using default)'}`);
  console.log(`🖥️  FRONTEND_URL : ${process.env.FRONTEND_URL || '(not set — using default)'}`);

  // Background Security Task: Cleanup expired OTPs every 1 hour
  const db = require('./config/db.config');
  const { startPaymentReconciliation } = require('./services/cron.service');
  
  // Start the background cron jobs
  startPaymentReconciliation();

  setInterval(async () => {
    try {
      const [result] = await db.query('DELETE FROM password_reset_otp WHERE expiry_time < NOW() OR is_used = TRUE');
      if (result.affectedRows > 0) {
        console.log(`🧹 Security Cleanup: Deleted ${result.affectedRows} expired/used OTP records.`);
      }
    } catch (err) {
      console.error('Cleanup task failed:', err);
    }
  }, 60 * 60 * 1000); 
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (err) => {
  console.error(`Unhandled Rejection: ${err.message}`);
});
