const express = require('express');
const {
  initiatePayment,
  ccavCallback,
  trackOrderStatus,
  orderLookup,
  pendingOrders,
  confirmOrder,
  cancelOrder,
  updateMerchantParam,
  updateBillingDetails,
  processRefund,
} = require('../controllers/payment.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const isAdmin = require('../middleware/isAdmin.middleware');

const router = express.Router();

// ── Initiate payment (student) ────────────────────────────────────────────────
router.get('/initiate', protect, initiatePayment);
router.post('/initiate', protect, initiatePayment);

// ── Check payment status ──────────────────────────────────────────────────────
router.get('/status/:orderId', protect, trackOrderStatus);

// ── Order lookup — full order details ────────────────────────────────────────
router.get('/order/:orderId', protect, authorize('admin'), orderLookup);

// ── Pending orders awaiting confirmation ─────────────────────────────────────
router.get('/pending-orders', protect, authorize('admin'), pendingOrders);

// ── Confirm / settle an order ─────────────────────────────────────────────────
router.post('/confirm', protect, authorize('admin'), confirmOrder);

// ── Cancel an order ───────────────────────────────────────────────────────────
router.post('/cancel', protect, authorize('admin'), cancelOrder);

// ── Update merchant params ────────────────────────────────────────────────────
router.post('/update-merchant-param', protect, authorize('admin'), updateMerchantParam);

// ── Update billing details ────────────────────────────────────────────────────
router.post('/update-billing-details', protect, authorize('admin'), updateBillingDetails);

// ── Refund ────────────────────────────────────────────────────────────────────
router.post('/refund', protect, isAdmin, processRefund);

// Note: /ccav-callback is defined in app.js to bypass CORS
module.exports = router;
