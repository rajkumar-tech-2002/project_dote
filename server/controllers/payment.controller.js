const { encrypt, decrypt } = require('../utils/ccavutil');
const Student = require('../models/student.model');
const crypto = require('crypto');
const Master = require('../models/master.model');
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
    console.log("-----------------------------------------");
    console.log("🚀 CCAvenue Callback Hit");
    console.log("Headers:", JSON.stringify(req.headers, null, 2));
    console.log("Body:", JSON.stringify(req.body, null, 2));
    console.log("-----------------------------------------");

    try {
        const encResp = req.body.encResp;
        if (!encResp) {
            console.error("❌ No encResp found in request body");
            return res.redirect(`${frontendUrl}/student/payment?error=No response from gateway`);
        }

        const decResp = decrypt(encResp, workingKey);
        console.log("✅ Decrypted Response:", decResp);
        
        const data = qs.parse(decResp);
        console.log("📦 Parsed Data:", data);
        
        const { 
            order_status: orderStatus, 
            tracking_id: trackingId, 
            merchant_param1: studentId, 
            order_id: orderId, 
            amount 
        } = data;

        // --- 1. Defensive Checks ---
        if (!orderId || !orderStatus) {
            console.error("❌ Missing critical fields in gateway response");
            return res.redirect(`${frontendUrl}/student/payment?error=Invalid response format`);
        }

        if (!studentId) {
            console.error('❌ Missing studentId in CCAvenue response (merchant_param1)');
            return res.redirect(`${frontendUrl}/student/payment?error=Invalid session parameters`);
        }

        // --- 2. Idempotency Check ---
        // Prevent duplicate processing if CCAvenue hits the callback multiple times
        const existingStudent = await Student.findByOrderId(orderId);
        if (existingStudent && existingStudent.application_status === 'Submitted') {
            console.log(`🔁 Duplicate Callback: Payment already processed for Order ID: ${orderId}`);
            return res.redirect(`${frontendUrl}/student/payment-status?status=Success&appNo=${existingStudent.application_no}&trackingId=${existingStudent.payment_id}`);
        }

        // --- 3. Authenticity & Amount Verification ---
        const student = await Student.findById(studentId);
        if (!student) {
            console.error("❌ Student not found for ID:", studentId);
            return res.redirect(`${frontendUrl}/student/payment?error=Student record missing`);
        }

        // Recalculate expected amount based on community and college choices
        const feeList = await Master.getAllFees();
        const envFee = Number(process.env.DEFAULT_APPLICATION_FEE || process.env.APPLICATION_FEE || 500);
        const defaultBaseFee = Number.isFinite(envFee) && envFee >= 0 ? Math.round(envFee) : 500;
        
        const c = (student.community || '').trim().toLowerCase();
        const sc_st_sca = ['sc', 'st', 'sca'].includes(c);
        
        let baseFee = defaultBaseFee;
        if (sc_st_sca) {
            baseFee = 0;
        } else if (c === 'mbc' || c === 'mbc/dnc' || c === 'mbc & dnc') {
            baseFee = 150; // Special requirement for MBC
        } else {
            const row = feeList.find(f => f.community && f.community.trim().toLowerCase() === c);
            if (row && Number.isFinite(Number(row.fees))) {
                baseFee = Math.round(Number(row.fees));
            }
        }

        // Count selected colleges
        let collegeCount = 0;
        try {
            const prefs = JSON.parse(student.college_choices || '[]');
            collegeCount = Array.isArray(prefs) ? prefs.filter(Boolean).length : 0;
        } catch (e) {
            console.error("❌ Error parsing college_choices:", e.message);
            collegeCount = 0;
        }

        // Total Fee = Base Fee * Number of Colleges
        // If no colleges selected yet, we assume 1 for the baseline if they reached this stage
        const effectiveCount = collegeCount > 0 ? collegeCount : 1;
        const expectedAmount = baseFee * effectiveCount;

        console.log(`🔍 Verification for Student ${studentId}: Community=${c}, BaseFee=${baseFee}, Colleges=${effectiveCount}, Expected=${expectedAmount}, Received=${amount}`);

        if (parseFloat(amount) !== parseFloat(expectedAmount)) {
            console.error(`❌ SECURITY ALERT: Amount Tampering Detected! Expected: ${expectedAmount}, Received: ${amount}`);
            return res.redirect(`${frontendUrl}/student/payment-status?status=Failed&error=Amount mismatch detected`);
        }

        // --- 4. Process Success ---
        if (orderStatus === 'Success' && trackingId) {
            console.log(`💰 Payment Successful for Student ID: ${studentId}. Updating database...`);
            const appNo = await Student.submit(studentId, trackingId, { 
                orderId, 
                amount 
            });
            console.log(`✅ Student Record Updated. Application No: ${appNo}`);
            
            return res.redirect(`${frontendUrl}/student/payment-status?status=Success&appNo=${appNo}&trackingId=${trackingId}`);
        } 
        // --- 5. Process Failure/Other ---
        else {
            console.warn(`⚠️ Payment Status: ${orderStatus} for Student ID: ${studentId}`);
            return res.redirect(`${frontendUrl}/student/payment-status?status=${orderStatus || 'Failed'}&orderId=${orderId}`);
        }
    } catch (err) {
        console.error('❌ Payment Callback Critical Error:', err);
        res.redirect(`${frontendUrl}/student/payment?error=Callback processing failed`);
    }
};
