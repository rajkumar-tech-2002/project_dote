const { encrypt, decrypt } = require('../utils/ccavutil');
const Student = require('../models/student.model');
const crypto = require('crypto');
const db = require('../config/db.config');
const qs = require('querystring');

// Load from environment (Must be properly set in production .env)
const workingKey = process.env.CCAVENUE_WORKING_KEY;
const accessCode = process.env.CCAVENUE_ACCESS_CODE;
const merchantId = process.env.CCAVENUE_MERCHANT_ID;
const backendUrl = process.env.BACKEND_URL || 'https://tnpoly.in';
const frontendUrl = process.env.FRONTEND_URL || 'https://tnpoly.in';
const ccavUrl = process.env.CCAVENUE_URL || 'https://secure.ccavenue.com/transaction/transaction.do?command=initiateTransaction';

exports.initiatePayment = async (req, res) => {
    try {
        const studentId = req.user.id;
        const student = await Student.findById(studentId);
        
        if (!student) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }

        // Validate amount (e.g. read from fee_amount or fixed amount)
        const amount = req.query.amount || req.body.amount || 1.00; 

        // Order ID must be unique
        const orderId = req.query.orderId || req.body.orderId || `ORD${Date.now().toString(36).toUpperCase()}_${studentId}`;
        const redirectUrl = `${backendUrl}/api/payment/ccav-callback`;
        const cancelUrl = `${backendUrl}/api/payment/ccav-callback`;

        // CCAvenue expects parameters in a specific string format: key=value&key=value
        const paymentData = [
            `merchant_id=${merchantId}`,
            `order_id=${orderId}`,
            `currency=INR`,
            `amount=${amount}`,
            `redirect_url=${redirectUrl}`,
            `cancel_url=${cancelUrl}`,
            `language=EN`,
            `merchant_param1=${studentId}`,
            `billing_name=${student.student_name || 'Applicant'}`,
            `billing_email=${student.email || ''}`,
            `billing_tel=${student.mobile || ''}`
        ].join('&');

        const encRequest = encrypt(paymentData, workingKey);

        // Instead of returning JSON, return an auto-submitting HTML form
        const formHtml = `
            <html>
            <head>
                <title>Redirecting to Payment...</title>
            </head>
            <body>
                <center><h2>Please wait, redirecting to CCAvenue...</h2></center>
                <form id="nonseamless" method="post" name="redirect" action="${ccavUrl}"> 
                    <input type="hidden" name="encRequest" value="${encRequest}">
                    <input type="hidden" name="access_code" value="${accessCode}">
                </form>
                <script language='javascript'>document.redirect.submit();</script>
            </body>
            </html>
        `;

        res.setHeader('Content-Type', 'text/html');
        res.send(formHtml);
    } catch (err) {
        console.error('Payment Initiation Error:', err);
        res.status(500).json({ success: false, message: 'Failed to initiate payment' });
    }
};

exports.ccavCallback = async (req, res) => {
    try {
        // CCAvenue sends encResp via POST
        const encResp = req.body.encResp;
        if (!encResp) {
            return res.redirect(`${frontendUrl}/student/payment?error=No response from gateway`);
        }

        const decResp = decrypt(encResp, workingKey);
        
        // decResp is like: order_id=XYZ&tracking_id=123&bank_ref_no=456&order_status=Success&merchant_param1=studentId
        const data = qs.parse(decResp);
        
        const orderStatus = data.order_status;
        const trackingId = data.tracking_id;
        const studentId = data.merchant_param1;
        const orderId = data.order_id;
        const amount = data.amount;

        if (!studentId) {
            console.error('Missing studentId in CCAvenue response (merchant_param1)');
            return res.redirect(`${frontendUrl}/student/payment?error=Invalid session parameters`);
        }

        if (orderStatus === 'Success') {
            // Passing Tracking ID as the primary paymentId, and the others as metadata
            const appNo = await Student.submit(studentId, trackingId, { 
                orderId, 
                amount 
            });
            
            return res.redirect(`${frontendUrl}/student/payment-status?status=Success&appNo=${appNo}&trackingId=${trackingId}`);
        } else {
            // Failure or Aborted logic
            return res.redirect(`${frontendUrl}/student/payment-status?status=${orderStatus}&orderId=${orderId}`);
        }
    } catch (err) {
        console.error('Payment Callback Error:', err);
        res.redirect(`${frontendUrl}/student/payment?error=Callback processing failed`);
    }
};
