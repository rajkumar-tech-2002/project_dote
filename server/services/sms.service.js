const axios = require('axios');
const db = require('../config/db.config');

/**
 * Send SMS using SMSMessenger API
 * @param {string} mobile - 10-digit mobile number
 * @param {string} otp - 6-digit OTP
 */
const sendOTPviaSMS = async (mobile, otp) => {
  try {
    const params = {
      user: 'TNPOLY',
      password: 'TNPOLY@26',
      senderid: 'TNPOLY',
      channel: 'Trans',
      DCS: 0,
      flashsms: 0,
      number: mobile,
      text: `OTP to regenerate your TNPOLY login password is ${otp}`,
      route: 6,
      peid: '1201159307362740084',
      DLTTemplateId: '1707174168715378417'
    };

    const response = await axios.get('http://panel.smsmessenger.in/api/mt/SendSMS', { params });
    
    // Log to DB
    await db.query(
      'INSERT INTO sms_logs (mobile, message, status, response) VALUES (?, ?, ?, ?)',
      [mobile, params.text, 'OTP', JSON.stringify(response.data)]
    );

    console.log(`[SMS Service] OTP sent to ${mobile}. Response:`, response.data);
    return response.data;
  } catch (error) {
    console.error(`[SMS Service] Error sending OTP to ${mobile}:`, error.message);
    // Log failure to DB
    try {
      await db.query(
        'INSERT INTO sms_logs (mobile, message, status, response) VALUES (?, ?, ?, ?)',
        [mobile, 'OTP', 'ERROR', `ERROR: ${error.message}`]
      );
    } catch (logErr) {
      console.error('[SMS Service] Could not log OTP failure:', logErr.message);
    }
    throw error;
  }
};

/**
 * Send Application Status SMS
 * @param {string} mobile 
 * @param {string} name 
 * @param {string} status - 'FAILED', 'PENDING', 'SUCCESS'
 */
const sendApplicationStatusSMS = async (mobile, name, status) => {
  try {
    const templates = {
      'FAILED': {
        id: '1707174168696721152',
        text: `Dear ${name}, your application for TNPOLY ADMISSION is failed. Please try again- TNPOLY`
      },
      'PENDING': {
        id: '1707174168701009924',
        text: `Dear ${name}, your application for TNPOLY ADMISSION is pending- TNPOLY`
      },
      'SUCCESS': {
        id: '1707174168705109853',
        text: `Dear ${name}, your application for TNPOLY ADMISSION is successfully submitted- TNPOLY`
      }
    };

    const config = templates[status.toUpperCase()];
    if (!config) {
      console.warn(`[SMS Service] No template found for status: ${status}`);
      return;
    }

    const params = {
      user: 'TNPOLY',
      password: 'TNPOLY@26',
      senderid: 'TNPOLY',
      channel: 'Trans',
      DCS: 0,
      flashsms: 0,
      number: mobile,
      text: config.text,
      route: 6,
      peid: '1201159307362740084',
      DLTTemplateId: config.id
    };

    const response = await axios.get('http://panel.smsmessenger.in/api/mt/SendSMS', { params });
    
    // Log to DB
    await db.query(
      'INSERT INTO sms_logs (mobile, message, status, response) VALUES (?, ?, ?, ?)',
      [mobile, config.text, status, JSON.stringify(response.data)]
    );

    console.log(`[SMS Service] Status SMS sent to ${mobile} for status ${status}`);
    return response.data;
  } catch (error) {
    console.error(`[SMS Service] Error sending status SMS to ${mobile}:`, error.message);
    // Log failure to DB if possible
    try {
      await db.query(
        'INSERT INTO sms_logs (mobile, message, status, response) VALUES (?, ?, ?, ?)',
        [mobile, 'N/A', status, `ERROR: ${error.message}`]
      );
    } catch (logErr) {
      console.error('[SMS Service] Could not even log failure:', logErr.message);
    }
  }
};

module.exports = {
  sendOTPviaSMS,
  sendApplicationStatusSMS
};
