const { encrypt, decrypt } = require('../utils/ccavutil');
const Student = require('../models/student.model');
const Master = require('../models/master.model');
const db = require('../config/db.config');
const qs = require('querystring');
const { sendApplicationStatusSMS } = require('../services/sms.service');
const { sendConfirmationEmail } = require('../services/notification.service');
const axios = require('axios');

const workingKey = process.env.CCAVENUE_WORKING_KEY;
const accessCode = process.env.CCAVENUE_ACCESS_CODE;
const merchantId = process.env.CCAVENUE_MERCHANT_ID;
// Explicitly force the backendURL default to the live server to avoid localhost leakage into CCAvenue payloads
const backendUrl = process.env.BACKEND_URL || 'https://tnpoly.in'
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
async function computeExpectedAmount(student, isAddon = false, addonCount = 0) {
  const base = await getBaseFee(student.community);
  if (isAddon) {
    // Standardize addon multiplier to at least 1
    return base * Math.max(Number(addonCount) || 1, 1);
  }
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
    const isAddon = req.query.isAddon === 'true';
    const newCollegesStr = req.query.newColleges || '';
    const newColleges = newCollegesStr.split(',').filter(Boolean);
    
    const amount = await computeExpectedAmount(student, isAddon, newColleges.length);

    const orderId = `ORD${Date.now().toString(36).toUpperCase()}_${studentId}`;
    
    // IMPORTANT: Force the callback URL to the live domain so CCAvenue doesn't block it with 10002.
    // Ensure it strictly uses the domain associated with the Access Code.
    const forcedBackendUrl = process.env.BACKEND_URL || 'https://tnpoly.in'
      
    const callbackUrl = `${forcedBackendUrl}/api/payment/ccav-callback`;

    const paymentData = [
      `merchant_id=${merchantId}`,
      `order_id=${orderId}`,
      `currency=INR`,
      `amount=${amount}`,
      `redirect_url=${callbackUrl}`,
      `cancel_url=${callbackUrl}`,
      `language=EN`,
      `merchant_param1=${studentId}`,
      `merchant_param2=${isAddon ? 'ADDON' : 'INITIAL'}`,
      `merchant_param3=${newCollegesStr}`,
      `billing_name=${student.student_name || 'Applicant'}`,
      `billing_email=${student.email || ''}`,
      `billing_tel=${student.mobile || ''}`,
    ].join('&');

    const encRequest = encrypt(paymentData, workingKey);

    // Save the orderId in database before redirecting so cron / tracker knows what to check
    await Student.updatePaymentInitiation(studentId, orderId);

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

    const data = qs.parse(decResp || '');
    console.log('Decrypted response object:', data);

    // Accept multiple possible field names returned by CCAvenue
    const orderStatus = data.order_status || data.Order_Status || data.status || '';
    const orderId = data.order_id || data.order_no || data.orderNo || '';
    const trackingId = data.tracking_id || data.reference_no || data.referenceNo || data.ref_no || '';
    const studentId = data.merchant_param1 || data.merchant_param_1 || '';
    const amount = data.amount || data.order_amt || data.order_amount || '';

    // ── Idempotency Check #1: payment_transactions (strongest guard) ──────
    // If we already have a reconciled row for this order, skip entirely.
    const [existingTxRows] = await db.query(
      'SELECT id, reconciled, application_no FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC LIMIT 1',
      [orderId]
    );
    if (existingTxRows.length > 0 && existingTxRows[0].reconciled === 1) {
      console.log(`✅ Order ${orderId} already reconciled in payment_transactions. Skipping.`);
      const appNo = existingTxRows[0].application_no;
      return res.redirect(
        `${frontendUrl}/student/payment-status?status=Success&appNo=${appNo}&trackingId=${trackingId}`
      );
    }

    // ── Basic validation ──────────────────────────────────────────────────
    if (!orderId || !orderStatus) {
      console.error('Missing orderId or orderStatus in gateway response');
      return res.redirect(`${frontendUrl}/student/payment?error=Invalid response format`);
    }
    if (!studentId) {
      console.error('Missing merchant_param1 (studentId) in gateway response');
      return res.redirect(`${frontendUrl}/student/payment?error=Invalid session parameters`);
    }

    // ── Idempotency Check #2: student_master application_status ──────────
    const existingByOrder = await Student.findByOrderId(orderId);
    if (existingByOrder && existingByOrder.application_status === 'Submitted') {
      console.log(`✅ Order ${orderId} already submitted (student_master). Skipping.`);
      return res.redirect(
        `${frontendUrl}/student/payment-status?status=Success&appNo=${existingByOrder.application_no}&trackingId=${existingByOrder.payment_id}`
      );
    }

    // ── Load student ──────────────────────────────────────────────────────
    const student = await Student.findById(studentId);
    if (!student) {
      console.error('Student not found for ID:', studentId);
      return res.redirect(`${frontendUrl}/student/payment?error=Student record missing`);
    }

    // ── Insert / update audit row in payment_transactions ─────────────────
    // Uses ON DUPLICATE KEY UPDATE so that a double-callback (server + browser)
    // never causes a silent INSERT failure — it just updates the existing row.
    let auditId = existingTxRows.length > 0 ? existingTxRows[0].id : null;
    try {
      const raw = JSON.stringify(data);
      const studentIdNum = studentId ? Number(studentId) : null;
      const amountNum = amount ? parseFloat(amount) : null;
      const paymentMethod = data.payment_mode || data.card_name || null;

      if (auditId) {
        // Row already exists from a prior non-reconciled attempt — update it
        await db.query(
          `UPDATE payment_transactions
           SET gateway_status=?, tracking_id=?, amount=?, payment_method=?, card_name=?, raw_payload=?, updated_at=NOW()
           WHERE id=?`,
          [orderStatus, trackingId || null, amountNum, paymentMethod, data.card_name || null, raw, auditId]
        );
        console.log('✅ Updated existing payment_transactions row id:', auditId);
      } else {
        const [insertRes] = await db.query(
          `INSERT INTO payment_transactions
             (student_id, order_id, tracking_id, gateway_status, amount, currency, payment_method, card_name, raw_payload, application_no)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
           ON DUPLICATE KEY UPDATE
             gateway_status  = VALUES(gateway_status),
             tracking_id     = COALESCE(VALUES(tracking_id), tracking_id),
             amount          = COALESCE(VALUES(amount), amount),
             payment_method  = COALESCE(VALUES(payment_method), payment_method),
             raw_payload     = VALUES(raw_payload),
             updated_at      = NOW()`,
          [studentIdNum, orderId, trackingId || null, orderStatus, amountNum, data.currency || null, paymentMethod, data.card_name || null, raw]
        );
        auditId = insertRes && insertRes.insertId ? insertRes.insertId : null;
        console.log('✅ Inserted payment_transactions id:', auditId);
      }
    } catch (auditErr) {
      // Log full error — sqlMessage gives the exact MySQL error
      console.error('❌ payment_transactions INSERT/UPDATE failed:', auditErr.code, auditErr.sqlMessage || auditErr.message);
      // Continue — student submission must NOT be blocked by an audit failure
    }

    // ── Process result ────────────────────────────────────────────────────
    const statusNorm = String(orderStatus || '').toLowerCase();
    if ((statusNorm === 'success' || statusNorm === 'successful') && trackingId) {
      console.log(`Payment success for student ${studentId}, tracking ${trackingId}`);

      const isAddon = data.merchant_param2 === 'ADDON';
      const newCollegesStr = data.merchant_param3 || '';
      const newColleges = newCollegesStr.split(',').filter(Boolean);

      // ── Amount verification against fees_master ───────────────────────────
      const expectedAmount = await computeExpectedAmount(
        student,
        isAddon,
        newColleges.length
      );

      const expected = parseFloat(expectedAmount);
      const receivedAmount = parseFloat(amount || 0);

      console.log(
        `💰 Fee check — community: ${student.community}, type: ${isAddon ? 'ADDON' : 'INITIAL'}, expected: ${expected}, received: ${receivedAmount}`
      );

      // Accept:
      // ✅ exact amount
      // ✅ higher amount
      // Reject:
      // ❌ lower amount
      if (receivedAmount < expected) {
        console.error(`❌ Insufficient amount! Expected minimum ${expected}, got ${receivedAmount}`);
        if (auditId) {
          await db.query(
            'UPDATE payment_transactions SET gateway_status=?, updated_at=NOW() WHERE id=?',
            ['AmountMismatch', auditId]
          ).catch(e => console.error('Failed to mark AmountMismatch:', e.message));
        }
        return res.redirect(
          `${frontendUrl}/student/payment-status?status=Failed&error=Insufficient amount detected`
        );
      }

      console.log('✅ Payment amount verified successfully');

      // If student is not yet submitted but performing an 'addon' payment, 
      // we should treat it as a submission if they have no application_no.
      try {
        if (isAddon && student.application_no) {
          await Student.appendAddonData(studentId, {
            newColleges,
            paymentId: trackingId,
            orderId,
            amount: receivedAmount,
            transactionType: 'Addon College Payment'
          });

          // Mark audit row reconciled for addon payment
          if (auditId) {
            await db.query(
              'UPDATE payment_transactions SET reconciled=1, reconciled_at=NOW(), application_no=?, updated_at=NOW() WHERE id=?',
              [student.application_no, auditId]
            ).catch(e => console.error('Failed to reconcile audit row (addon):', e.message));
          }

          return res.redirect(
            `${frontendUrl}/student/payment-status?status=Success&appNo=${student.application_no}&trackingId=${trackingId}&addon=true&count=${newColleges.length}`
          );
        } else {
          // Either it's INITIAL payment OR it's an addon payment for a DRAFT application.
          const appNo = await Student.submit(studentId, student.admission_type, trackingId, { orderId, amount: receivedAmount });
          console.log('✅ Application number assigned:', appNo);

          // Mark audit row reconciled with final application_no
          if (auditId) {
            await db.query(
              'UPDATE payment_transactions SET reconciled=1, reconciled_at=NOW(), application_no=?, updated_at=NOW() WHERE id=?',
              [appNo, auditId]
            ).catch(e => console.error('Failed to reconcile audit row:', e.message));
          }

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
      } catch (submitErr) {
        console.error('❌ STUDENT SUBMIT FAILED:', submitErr);
        console.error(submitErr.stack);
        // Mark audit row as unreconciled so admin can investigate
        if (auditId) {
          await db.query(
            'UPDATE payment_transactions SET reconciled=0, updated_at=NOW() WHERE id=?',
            [auditId]
          ).catch(e => console.error('Failed to update audit row after submit failure:', e.message));
        }
        return res.redirect(`${frontendUrl}/student/payment?error=Submission failed after payment. Please contact support. Tracking ID: ${trackingId}`);
      }
    }

    // Failed / Aborted / Cancelled
    console.warn(`Payment status: ${orderStatus} for student ${studentId}`);
    // Ensure we have recorded the non-success status in audit row (already created above), nothing else to do.
    return res.redirect(
      `${frontendUrl}/student/payment-status?status=${orderStatus || 'Failed'}&orderId=${orderId}`
    );
  } catch (err) {
    console.error('❌ CCAvenue callback CRITICAL error:', err);
    console.error(err.stack);
    return res.redirect(`${frontendUrl}/student/payment?error=Callback processing failed`);
  }
};

// Helper to check a single orderId and auto-process dropped successful orders
async function checkOrderStatus(orderId) {
  if (!orderId) {
    throw new Error('Order ID is required');
  }

  const payload = JSON.stringify({ order_no: orderId });
  const encRequest = encrypt(payload, workingKey);

  const ccavApiUrl = process.env.CCAVENUE_API_URL || 'https://api.ccavenue.com/apis/servlet/DoWebTrans';

  const params = new URLSearchParams({
    enc_request: encRequest,
    access_code: accessCode,
    command: 'orderStatusTracker',
    request_type: 'JSON',
    response_type: 'JSON',
    version: '1.2'
  });

  const response = await axios.post(ccavApiUrl, params.toString(), {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  });

  const responseData = response.data;

  let encResp;
  if (typeof responseData === 'string' && responseData.includes('enc_response=')) {
    const parsedResp = qs.parse(responseData.replace(/\r?\n|\r/g, ''));
    encResp = parsedResp.enc_response || parsedResp.enc_resp;
  } else if (responseData && (responseData.enc_response || responseData.enc_resp)) {
    encResp = responseData.enc_response || responseData.enc_resp;
  }

  if (!encResp) {
    throw new Error('No enc_response found in status tracker API');
  }

  const decrypted = decrypt(encResp.trim(), workingKey);
  let jsonData;
  try {
    jsonData = JSON.parse(decrypted);
  } catch (e) {
    throw new Error('Failed to parse CCAvenue API response');
  }

  const statusResult = jsonData.Order_Status_Result || jsonData;

  if (statusResult && (statusResult.order_status === 'Successful' || statusResult.order_status === 'Success')) {
    const existing = await Student.findByOrderId(orderId);
    if (existing && existing.application_status !== 'Submitted') {
      console.log(`[Order Tracker] Found dropped successful order ${orderId} for student ${existing.id}. Processing now.`);

      const trackingId = statusResult.reference_no || statusResult.tracking_id;
      const amount = statusResult.order_amt || statusResult.amount;
      const studentId = existing.id;

      const isAddon = statusResult.merchant_param2 === 'ADDON';
      const newCollegesStr = statusResult.merchant_param3 || '';
      const newColleges = newCollegesStr.split(',').filter(Boolean);
      const receivedAmount = parseFloat(amount);
      const expectedAmount = await computeExpectedAmount(existing, isAddon, newColleges.length);

      const expected = parseFloat(expectedAmount);

      if (receivedAmount >= expected && trackingId) {
        console.log(`✅ [Order Tracker] Payment amount verified for order ${orderId}`);
        if (isAddon && existing.application_no) {
          await Student.appendAddonData(studentId, {
            newColleges,
            paymentId: trackingId,
            orderId,
            amount: receivedAmount,
            transactionType: 'Addon College Payment'
          });
          statusResult.auto_processed = true;
        } else {
          // Regular or Addon-for-draft
          const appNo = await Student.submit(studentId, existing.admission_type, trackingId, { orderId, amount: receivedAmount });
          console.log(`[Order Tracker] Successfully submitted application and auto-resolved drop case. AppNo: ${appNo}`);

          const updatedStudent = await Student.findById(studentId);
          if (updatedStudent && updatedStudent.mobile) {
            sendApplicationStatusSMS(updatedStudent.mobile, updatedStudent.student_name, 'SUCCESS')
              .catch(err => console.error('[SMS Auto-Tracker Error]', err));
          }
          if (updatedStudent && updatedStudent.email) {
            sendConfirmationEmail(updatedStudent, true)
              .catch(err => console.error('[Mail Auto-Tracker Error]', err));
          }

          statusResult.auto_processed = true;
          statusResult.application_no = appNo;
        }
      } else {
        console.error(`[Order Tracker] Insufficient amount or missing trackingId for dropped order! Expected ${expectedAmount}, Got ${receivedAmount}`);
      }
    }
  }

  return jsonData;
}

// ── trackOrderStatus ──────────────────────────────────────────────────────────

exports.trackOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!orderId) {
      return res.status(400).json({ success: false, message: 'Order ID is required' });
    }

    const jsonData = await checkOrderStatus(orderId);
    return res.status(200).json({ success: true, data: jsonData });
  } catch (err) {
    console.error('Track Order Status Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to check order status', error: err.message });
  }
};

// ── Shared helper: call CCAvenue DoWebTrans API ───────────────────────────────

async function callCCAvAPI(command, payload) {
  const encRequest = encrypt(JSON.stringify(payload), workingKey);
  const ccavApiUrl = process.env.CCAVENUE_API_URL || 'https://api.ccavenue.com/apis/servlet/DoWebTrans';

  const params = new URLSearchParams({
    enc_request: encRequest,
    access_code: accessCode,
    command,
    request_type: 'JSON',
    response_type: 'JSON',
    version: command === 'getPendingOrders' ? '1.1' : '1.2'
  });

  const response = await axios.post(ccavApiUrl, params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
  });

  const responseData = response.data;
  console.log(`[CCAvenue API raw response for ${command}]:`, responseData);
  let encResp;

  if (typeof responseData === 'string' && responseData.includes('enc_response=')) {
    const parsedResp = qs.parse(responseData.replace(/\r?\n|\r/g, ''));
    encResp = parsedResp.enc_response || parsedResp.enc_resp;
  } else if (responseData && (responseData.enc_response || responseData.enc_resp)) {
    encResp = responseData.enc_response || responseData.enc_resp;
  }

  if (!encResp) {
    throw new Error(`No enc_response from CCAvenue for command: ${command}`);
  }

  const cleanEncResp = encResp.trim();
  const isHex = /^[0-9a-fA-F]+$/.test(cleanEncResp);
  if (!isHex) {
    throw new Error(`CCAvenue returned unencrypted error: "${cleanEncResp}"`);
  }

  const decrypted = decrypt(cleanEncResp, workingKey);
  try {
    return JSON.parse(decrypted);
  } catch {
    throw new Error(`Failed to parse CCAvenue response for command: ${command} — raw: ${decrypted}`);
  }
}

// ── orderLookup ───────────────────────────────────────────────────────────────

exports.orderLookup = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!orderId) {
      return res.status(400).json({ success: false, message: 'Order ID is required' });
    }

    const data = await callCCAvAPI('orderLookup', { order_no: orderId });

    return res.status(200).json({ success: true, data });
  } catch (err) {
    console.error('Order Lookup Error:', err.message);
    return res.status(200).json({ success: false, message: err.message });
  }
};

// ── pendingOrders ─────────────────────────────────────────────────────────────

exports.pendingOrders = async (req, res) => {
  try {
    const data = await callCCAvAPI('getPendingOrders', {});

    return res.status(200).json({ success: true, data });
  } catch (err) {
    console.error('Pending Orders Error:', err.message);
    return res.status(200).json({ success: false, message: err.message });
  }
};

// ── confirmOrder ──────────────────────────────────────────────────────────────

exports.confirmOrder = async (req, res) => {
  try {
    const { orderId, amount } = req.body;
    if (!orderId || !amount) {
      return res.status(400).json({ success: false, message: 'orderId and amount are required' });
    }

    const data = await callCCAvAPI('confirm', {
      order_no: orderId,
      amount: String(amount)
    });

    const result = data.Confirm_Order_Result || data;
    const success = result.recon_status === '0' || result.status === '0' || result.status === 0;

    return res.status(200).json({
      success,
      message: success ? 'Order confirmed successfully' : (result.reason || 'Order confirmation failed'),
      data: result
    });
  } catch (err) {
    console.error('Confirm Order Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to confirm order', error: err.message });
  }
};

// ── cancelOrder ───────────────────────────────────────────────────────────────

exports.cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.body;
    if (!orderId) {
      return res.status(400).json({ success: false, message: 'orderId is required' });
    }

    const data = await callCCAvAPI('cancel', { order_no: orderId });

    const result = data.Cancel_Order_Result || data;
    const success = result.recon_status === '0' || result.status === '0' || result.status === 0;

    return res.status(200).json({
      success,
      message: success ? 'Order cancelled successfully' : (result.reason || 'Order cancellation failed'),
      data: result
    });
  } catch (err) {
    console.error('Cancel Order Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to cancel order', error: err.message });
  }
};

// ── updateMerchantParam ───────────────────────────────────────────────────────

exports.updateMerchantParam = async (req, res) => {
  try {
    const { orderId, merchant_param1, merchant_param2, merchant_param3, merchant_param4, merchant_param5 } = req.body;
    if (!orderId) {
      return res.status(400).json({ success: false, message: 'orderId is required' });
    }

    const payload = { order_no: orderId };
    if (merchant_param1 !== undefined) payload.merchant_param1 = merchant_param1;
    if (merchant_param2 !== undefined) payload.merchant_param2 = merchant_param2;
    if (merchant_param3 !== undefined) payload.merchant_param3 = merchant_param3;
    if (merchant_param4 !== undefined) payload.merchant_param4 = merchant_param4;
    if (merchant_param5 !== undefined) payload.merchant_param5 = merchant_param5;

    const data = await callCCAvAPI('updateMerchantParam', payload);

    const result = data.Update_Merchant_Param_Result || data;
    const success = result.status === '0' || result.status === 0;

    return res.status(200).json({
      success,
      message: success ? 'Merchant params updated successfully' : (result.reason || 'Update failed'),
      data: result
    });
  } catch (err) {
    console.error('Update Merchant Param Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to update merchant params', error: err.message });
  }
};

// ── updateBillingDetails ──────────────────────────────────────────────────────

exports.updateBillingDetails = async (req, res) => {
  try {
    const { orderId, billing_name, billing_email, billing_tel, billing_address, billing_city, billing_state, billing_zip, billing_country } = req.body;
    if (!orderId) {
      return res.status(400).json({ success: false, message: 'orderId is required' });
    }

    const payload = { order_no: orderId };
    if (billing_name)    payload.billing_name    = billing_name;
    if (billing_email)   payload.billing_email   = billing_email;
    if (billing_tel)     payload.billing_tel     = billing_tel;
    if (billing_address) payload.billing_address = billing_address;
    if (billing_city)    payload.billing_city    = billing_city;
    if (billing_state)   payload.billing_state   = billing_state;
    if (billing_zip)     payload.billing_zip     = billing_zip;
    if (billing_country) payload.billing_country = billing_country;

    const data = await callCCAvAPI('updateBillingDetails', payload);

    const result = data.Update_Billing_Details_Result || data;
    const success = result.status === '0' || result.status === 0;

    return res.status(200).json({
      success,
      message: success ? 'Billing details updated successfully' : (result.reason || 'Billing update failed'),
      data: result
    });
  } catch (err) {
    console.error('Update Billing Details Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to update billing details', error: err.message });
  }
};

// Export helper for reuse by admin controller
exports.checkOrderStatus = checkOrderStatus;

// ── processRefund (Admin use typically) ──────────────────────────────────────

const RefundModel = require('../models/refund.model');

exports.processRefund = async (req, res) => {
  try {
    const adminId = req.user && req.user.id;
    const { trackingId, amount, orderId, reason } = req.body;
    if (!trackingId || !amount) {
      return res.status(400).json({ success: false, message: 'Tracking ID (reference_no) and Refund Amount are required.' });
    }

    // Persist refund attempt in DB
    const { id: refundId } = await RefundModel.createRefundRecord({
      admin_id: adminId,
      order_id: orderId || null,
      tracking_id: trackingId,
      refund_amount: amount,
      reason: reason || null,
    });

    // Prepare JSON payload for refund
    const payload = JSON.stringify({
      reference_no: trackingId,
      refund_amount: String(amount),
      command: 'refundOrder',
      order_no: orderId || ''
    });

    const encRequest = encrypt(payload, workingKey);
    const ccavApiUrl = process.env.CCAVENUE_API_URL || 'https://api.ccavenue.com/apis/servlet/DoWebTrans';

    const params = new URLSearchParams({
      enc_request: encRequest,
      access_code: accessCode,
      command: 'refundOrder',
      request_type: 'JSON',
      response_type: 'JSON',
      version: '1.2'
    });

    const response = await axios.post(ccavApiUrl, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });

    const responseData = response.data;
    
    // Parse CCAvenue's quirky response format
    let encResp;
    if (typeof responseData === 'string' && responseData.includes('enc_response=')) {
      const parsedResp = qs.parse(responseData.replace(/\r?\n|\r/g, ''));
      encResp = parsedResp.enc_response || parsedResp.enc_resp;
    } else if (responseData && (responseData.enc_response || responseData.enc_resp)) {
      encResp = responseData.enc_response || responseData.enc_resp;
    }

    if (!encResp) {
      await RefundModel.updateRefundRecord(refundId, { status: 'failed', gateway_response: JSON.stringify(responseData) });
      return res.status(500).json({ success: false, message: 'Invalid response from CCAvenue Refund API' });
    }

    const decrypted = decrypt(encResp.trim(), workingKey);
    let jsonData;
    try {
      jsonData = JSON.parse(decrypted);
    } catch (e) {
      await RefundModel.updateRefundRecord(refundId, { status: 'failed', gateway_response: decrypted });
      return res.status(500).json({ success: false, message: 'Failed to parse CCAvenue Refund API response', raw: decrypted });
    }

    // Check if the refund was successfully initiated
    const refundResult = jsonData.Refund_Order_Result || jsonData;
    if (refundResult && (refundResult.refund_status === '0' || refundResult.refund_status === 0)) {
      await RefundModel.updateRefundRecord(refundId, { status: 'success', gateway_response: JSON.stringify(refundResult) });
      return res.status(200).json({
        success: true,
        message: 'Refund initiated successfully',
        data: refundResult
      });
    } else {
      await RefundModel.updateRefundRecord(refundId, { status: 'failed', gateway_response: JSON.stringify(refundResult) });
      return res.status(400).json({
        success: false,
        message: refundResult.reason || 'Refund initiation failed',
        data: refundResult
      });
    }

  } catch (err) {
    console.error('Refund Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to process refund', error: err.message });
  }
};
