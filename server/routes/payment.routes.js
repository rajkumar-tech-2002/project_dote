const express = require('express');
const { initiatePayment, ccavCallback } = require('../controllers/payment.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

// Changed to GET so we can bounce directly to it with URL parameters
router.get('/initiate', protect, initiatePayment);
router.post('/initiate', protect, initiatePayment); // Keep both for fallback

// The callback must NOT be protected (no cookie from CCAvenue)
router.post('/ccav-callback', ccavCallback);

module.exports = router;
