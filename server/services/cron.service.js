const cron = require('node-cron');
const axios = require('axios');
const qs = require('querystring');
const db = require('../config/db.config');
const Student = require('../models/student.model');
const { encrypt, decrypt } = require('../utils/ccavutil');
const { sendApplicationStatusSMS } = require('./sms.service');
const { sendConfirmationEmail } = require('./notification.service');

const workingKey = process.env.CCAVENUE_WORKING_KEY;
const accessCode = process.env.CCAVENUE_ACCESS_CODE;
const ccavApiUrl = process.env.CCAVENUE_API_URL || 'https://api.ccavenue.com/apis/servlet/DoWebTrans';

// Duplicate exact same logic from payment controller (reusing fee calc is ideal, but let's replicate logic for cron safety)
async function getBaseFee(community) {
  const c = (community || '').trim().toLowerCase();
  const [feeList] = await db.query('SELECT community, fees FROM fees_master');
  const row = feeList.find(f => (f.community || '').trim().toLowerCase() === c);
  if (row && Number.isFinite(Number(row.fees))) {
    return Math.round(Number(row.fees));
  }
  const envFee = Number(process.env.DEFAULT_APPLICATION_FEE || 500);
  return Number.isFinite(envFee) && envFee >= 0 ? Math.round(envFee) : 500;
}

function collegeCount(college_choices) {
  try {
    const prefs = JSON.parse(college_choices || '[]');
    const n = Array.isArray(prefs) ? prefs.filter(Boolean).length : 0;
    return n > 0 ? n : 1;
  } catch {
    return 1;
  }
}

async function computeExpectedAmount(student) {
  const base = await getBaseFee(student.community);
  const count = collegeCount(student.college_choices);
  return base * count;
}

// Init cron task every 30 minutes
const startPaymentReconciliation = () => {
  cron.schedule('*/30 * * * *', async () => {
    console.log('[CRON] Starting Automated Payment Reconciliation...');
    try {
      // Find students whose payment was initiated > 15 mins ago, but not yet 'Submitted'
      const [dropped] = await db.query(
        `SELECT * FROM student_master 
         WHERE application_status != 'Submitted' 
           AND payment_order_id IS NOT NULL 
           AND payment_date < NOW() - INTERVAL 15 MINUTE`
      );

      if (!dropped || dropped.length === 0) {
        console.log('[CRON] No dropped payments found.');
        return;
      }

      console.log(`[CRON] Found ${dropped.length} dropped payment(s) to verify.`);

      for (let student of dropped) {
        const orderId = student.payment_order_id;
        try {
          const payload = JSON.stringify({ order_no: orderId });
          const encRequest = encrypt(payload, workingKey);
          
          const params = new URLSearchParams({
            enc_request: encRequest,
            access_code: accessCode,
            command: 'orderStatusTracker',
            request_type: 'JSON',
            response_type: 'JSON',
            version: '1.2'
          });

          const response = await axios.post(ccavApiUrl, params.toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
          });

          let encResp;
          const responseData = response.data;
          if (typeof responseData === 'string' && responseData.includes('enc_response=')) {
            const parsedResp = qs.parse(responseData.replace(/\\r?\\n|\\r/g, ''));
            encResp = parsedResp.enc_response || parsedResp.enc_resp;
          } else if (responseData && (responseData.enc_response || responseData.enc_resp)) {
            encResp = responseData.enc_response || responseData.enc_resp;
          }

          if (encResp) {
            const decrypted = decrypt(encResp.trim(), workingKey);
            const jsonData = JSON.parse(decrypted);
            const statusResult = jsonData.Order_Status_Result || jsonData;

            if (statusResult && (String(statusResult.order_status || '').toLowerCase() === 'successful' || String(statusResult.order_status || '').toLowerCase() === 'success')) {
              console.log(`[CRON] Payment successful for Order: ${orderId}. Reconciling...`);
              const trackingId = statusResult.reference_no || statusResult.tracking_id;
              const amount = statusResult.order_amt || statusResult.amount;

              const expectedAmount = await computeExpectedAmount(student);
              const receivedAmount = parseFloat(amount || 0);
              // Accept payments >= expected (covers gateway charges)
              if (receivedAmount >= parseFloat(expectedAmount) && trackingId) {
                // Finalize submission (ensure correct Student.submit signature)
                const appNo = await Student.submit(student.id, student.admission_type || student.admissionType || null, trackingId, { orderId, amount: receivedAmount });
                console.log(`[CRON] Order ${orderId} auto-reconciled. AppNo: ${appNo}`);

                if (student.mobile) {
                  sendApplicationStatusSMS(student.mobile, student.student_name, 'SUCCESS')
                    .catch(err => console.error('[CRON SMS Error]', err));
                }
                if (student.email) {
                  sendConfirmationEmail(student, true)
                    .catch(err => console.error('[CRON Mail Error]', err));
                }
              } else {
                console.warn(`[CRON] Amount mismatch for ${orderId}. Expected ${expectedAmount}, Got ${amount}`);
              }
            } else if (statusResult && (statusResult.order_status === 'Aborted' || statusResult.order_status === 'Failure' || statusResult.order_status === 'Unsuccessful')) {
              console.log(`[CRON] Order ${orderId} definitively failed (status: ${statusResult.order_status}). Clearing order ID...`);
              await db.query("UPDATE student_master SET payment_order_id = NULL WHERE id = ?", [student.id]);
            } else if (statusResult && statusResult.order_status === 'Awaited') {
              console.log(`[CRON] Order ${orderId} is 'Awaited' (Bank Delay). Leaving in queue to check next cycle.`);
            } else {
              console.log(`[CRON] Order ${orderId} still pending or unknown status: ${statusResult?.order_status}.`);
            }
          }
        } catch (err) {
          console.error(`[CRON] Error tracking order ${orderId}:`, err.message);
        }
      }
    } catch (err) {
      console.error('[CRON] Reconciliation failed:', err);
    }
  });

  console.log('[CRON] Payment Reconciliation Job scheduled (Runs every 30 mins).');
};

module.exports = { startPaymentReconciliation };
