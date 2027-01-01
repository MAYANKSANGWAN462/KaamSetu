const express = require('express');
const router = express.Router();
const {
  logPayment,
  createOrder,
  verifyPayment,
  handleWebhook,
  confirmPayment,
  getMyPayments,
  getJobPayments,
  getApplicationPayment
} = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

// ── Razorpay webhook — no auth; rawBody is saved by express.json verify in server.js ──
router.post('/webhook', handleWebhook);

// ── All routes below require authentication ──────────────
router.use(protect);

router.get('/mine', getMyPayments);
router.get('/job/:jobId', getJobPayments);
router.get('/application/:applicationId', getApplicationPayment);

// Cash payment
router.post('/', logPayment);

// Online payment (Razorpay)
router.post('/create-order', createOrder);
router.post('/verify', verifyPayment);

// Worker confirms cash receipt
router.put('/:id/confirm', confirmPayment);

module.exports = router;
