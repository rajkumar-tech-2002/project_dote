const { encrypt, decrypt } = require('../utils/ccavutil');
const Student = require('../models/student.model');
const Master = require('../models/master.model');
const db = require('../config/db.config');
const qs = require('querystring');
const { sendApplicationStatusSMS } = require('../services/sms.service');
const { sendConfirmationEmail } = require('../services/notification.service');

const workingKey = process.env.CCAVENUE_WORKING_KEY;
const accessCode = process.env.CCAVENUE_ACCESS_CODE;
const merchantId = process.env.CCAVENUE_MERCHANT_ID;
const backendUrl = process.env.BACKEND_URL || 'https://tnpoly.in';
const frontendUrl = process.env.FRONTEND_URL || 'https://tnpoly.in';
const ccavUrl = process.env.CCAVENUE_URL || 'https://secure.ccavenue.com/transaction/transaction.do?command=initiateTransaction';

// ── Helpers ──────────────────────────────────────────────────────────────────

// Returns the per-college base fee for the student's community from fees_master.
// SC / ST / SCA → 0 (as stored in fees_master; also safe-guards if missing).
async function getBaseFee(community) {
  const c = (community || '').trim().toLowerCase();

  const feeList = await Master.getAllFees();

  // Exact community match from DB (case-insensitive)
  const row = feeList.find(f => (f.community || '').trim().toLowerCase() === c);
  if (row && Number.isFinite(Number(row.fees))) {
    return Math.round(Number(row.fees));
  }

  // Fallback to env var, then hard default 500
  const envFee = Number(process.env.DEFAULT_APPLICATION_FEE || 500);
  return Number.isFinite(envFee) && envFee >= 0 ? Math.round(envFee) : 500;
}

// Returns number of college preferences (min 1 so payment can proceed even before step 7).
function collegeCount(college_choices) {
  try {
    const prefs = JSON.parse(college_choices || '[]');
    const n = Array.isArray(prefs) ? prefs.filter(Boolean).length : 0;
    return n > 0 ? n : 1;
  } catch {
    return 1;
  }
}

// Single source-of-truth: total amount = base fee × number of selected colleges.
async function computeExpectedAmount(student) {
  const base = await getBaseFee(student.community);
  const count = collegeCount(student.college_choices);
  return base * count;
}

// ── initiatePayment ───────────────────────────────────────────────────────────

exports.initiatePayment = async (req, res) => {
  try {
    const studentId = req.user.id;
    const student = await Student.findById(studentId);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Amount is always computed from fees_master — never trusted from the request.
    const amount = await computeExpectedAmount(student);

    const orderId = `ORD${Date.now().toString(36).toUpperCase()}_${studentId}`;
    const callbackUrl = `${backendUrl}/api/payment/ccav-callback`;

    const paymentData = [
      `merchant_id=${merchantId}`,
      `order_id=${orderId}`,
      `currency=INR`,
      `amount=${amount}`,
      `redirect_url=${callbackUrl}`,
      `cancel_url=${callbackUrl}`,
      `language=EN`,
      `merchant_param1=${studentId}`,
      `billing_name=${student.student_name || 'Applicant'}`,
      `billing_email=${student.email || ''}`,
      `billing_tel=${student.mobile || ''}`,
    ].join('&');

    const encRequest = encrypt(paymentData, workingKey);

    const formHtml = `
      <html>
        <head><title>Redirecting to Payment...</title></head>
        <body>
          <center><h2>Please wait, redirecting to CCAvenue...</h2></center>
          <form id="nonseamless" method="post" name="redirect" action="${ccavUrl}">
            <input type="hidden" name="encRequest" value="${encRequest}">
            <input type="hidden" name="access_code" value="${accessCode}">
          </form>
          <script>document.redirect.submit();</script>
        </body>
      </html>`;

    res.setHeader('Content-Type', 'text/html');
    return res.send(formHtml);
  } catch (err) {
    console.error('Payment Initiation Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to initiate payment' });
  }
};

// ── ccavCallback ──────────────────────────────────────────────────────────────

exports.ccavCallback = async (req, res) => {
  console.log('--- CCAvenue Callback ---');
  console.log('Body:', JSON.stringify(req.body));

  try {
    const encResp = req.body.encResp;
    if (!encResp) {
      console.error('No encResp in callback body');
      return res.redirect(`${frontendUrl}/student/payment?error=No response from gateway`);
    }

    const decResp = decrypt(encResp, workingKey);
    console.log('Decrypted response:', decResp);

    const data = qs.parse(decResp);
    const {
      order_status: orderStatus,
      tracking_id: trackingId,
      merchant_param1: studentId,
      order_id: orderId,
      amount,
    } = data;

    // ── Basic validation ──────────────────────────────────────────────────
    if (!orderId || !orderStatus) {
      console.error('Missing orderId or orderStatus in gateway response');
      return res.redirect(`${frontendUrl}/student/payment?error=Invalid response format`);
    }
    if (!studentId) {
      console.error('Missing merchant_param1 (studentId) in gateway response');
      return res.redirect(`${frontendUrl}/student/payment?error=Invalid session parameters`);
    }

    // ── Idempotency: skip if already processed ────────────────────────────
    const existing = await Student.findByOrderId(orderId);
    if (existing && existing.application_status === 'Submitted') {
      console.log(`Duplicate callback for order ${orderId} — already processed`);
      return res.redirect(
        `${frontendUrl}/student/payment-status?status=Success&appNo=${existing.application_no}&trackingId=${existing.payment_id}`
      );
    }

    // ── Load student ──────────────────────────────────────────────────────
    const student = await Student.findById(studentId);
    if (!student) {
      console.error('Student not found for ID:', studentId);
      return res.redirect(`${frontendUrl}/student/payment?error=Student record missing`);
    }

    // ── Amount verification against fees_master ───────────────────────────
    const expectedAmount = await computeExpectedAmount(student);
    const receivedAmount = parseFloat(amount);

    console.log(
      `Fee check — community: ${student.community}, expected: ${expectedAmount}, received: ${receivedAmount}`
    );

    if (receivedAmount !== parseFloat(expectedAmount)) {
      console.error(`Amount mismatch! Expected ${expectedAmount}, got ${receivedAmount}`);
      return res.redirect(
        `${frontendUrl}/student/payment-status?status=Failed&error=Amount mismatch detected`
      );
    }

    // ── Process result ────────────────────────────────────────────────────
    if (orderStatus === 'Success' && trackingId) {
      console.log(`Payment success for student ${studentId}, tracking ${trackingId}`);

      const appNo = await Student.submit(studentId, trackingId, { orderId, amount });
      console.log('Application number assigned:', appNo);

      // Trigger SUCCESS Notifications (Non-blocking)
      const updatedStudent = await Student.findById(studentId);
      if (updatedStudent && updatedStudent.mobile) {
        sendApplicationStatusSMS(updatedStudent.mobile, updatedStudent.student_name, 'SUCCESS')
          .catch(err => console.error('[SMS Callback Error]', err));
      }
      if (updatedStudent && updatedStudent.email) {
        sendConfirmationEmail(updatedStudent, true)
          .catch(err => console.error('[Mail Callback Error]', err));
      }

      return res.redirect(
        `${frontendUrl}/student/payment-status?status=Success&appNo=${appNo}&trackingId=${trackingId}`
      );
    }

    // Failed / Aborted / Cancelled
    console.warn(`Payment status: ${orderStatus} for student ${studentId}`);
    return res.redirect(
      `${frontendUrl}/student/payment-status?status=${orderStatus || 'Failed'}&orderId=${orderId}`
    );
  } catch (err) {
    console.error('CCAvenue callback error:', err);
    return res.redirect(`${frontendUrl}/student/payment?error=Callback processing failed`);
  }
};
