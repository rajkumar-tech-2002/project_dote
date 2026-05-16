const express = require('express');
const {
  register,
  login,
  logout,
  changePassword,
  sendOTP,
  verifyOTP,
  resetPasswordOTP,
  getStudentByAadhaar,
} = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');
const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/logout', logout);
router.post('/change-password', protect, changePassword);

// Aadhaar Auto-Fetch
router.get('/student-by-aadhar/:aadhar', getStudentByAadhaar);

// Check Availability (Email/Mobile)
const { checkAvailability } = require('../controllers/auth.controller');
router.get('/check-availability', checkAvailability);

// OTP Based Password Reset
router.post('/student/send-otp', sendOTP);
router.post('/student/verify-otp', verifyOTP);
router.post('/student/reset-password-otp', resetPasswordOTP);

module.exports = router;
