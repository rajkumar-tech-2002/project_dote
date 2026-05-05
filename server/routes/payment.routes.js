const express = require('express');
const { initiatePayment, ccavCallback, trackOrderStatus, processRefund } = require('../controllers/payment.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

// Changed to GET so we can bounce directly to it with URL parameters
router.get('/initiate', protect, initiatePayment);
router.post('/initiate', protect, initiatePayment); // Keep both for fallback

// Check payment status on demand
router.get('/status/:orderId', protect, trackOrderStatus);

// Initiate a refund (should Ideally be protected with Admin middleware later)
router.post('/refund', protect, processRefund);

// Note: /ccav-callback is defined in app.js to bypass CORS
module.exports = router;
