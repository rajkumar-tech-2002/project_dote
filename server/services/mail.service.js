const nodemailer = require('nodemailer');
const db = require('../config/db.config');

/**
 * Send a single email.
 * Without SMTP_HOST → skips send, logs preview, returns { skipped: true }.
 */
async function sendMail({ to, subject, text, html, attachments = [], studentId = null }) {
  const host = process.env.SMTP_HOST;
  if (!host) {
    const preview = (text || html || '').slice(0, 200);
    console.log(`[mail] SMTP not configured. Would send to ${to}: ${subject}\n${preview}...`);
    return { ok: false, skipped: true };
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true';
  const tlsReject =
    String(process.env.SMTP_TLS_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false';

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS != null && String(process.env.SMTP_PASS) !== ''
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    tls: tlsReject ? undefined : { rejectUnauthorized: false },
    connectionTimeout: 10000, // 10 seconds
    greetingTimeout: 10000,   // 10 seconds
    socketTimeout: 20000,     // 20 seconds
    debug: true,
    logger: true
  });

  try {
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || `"DOTE Portal" <${process.env.SMTP_USER || 'noreply@localhost'}>`,
      to,
      subject,
      text,
      html,
      attachments,
    });

    // Log success to DB
    try {
      await db.query(
        'INSERT INTO mail_logs (recipient_email, subject, status, error_message, student_id) VALUES (?, ?, ?, ?, ?)',
        [to, subject, 'SUCCESS', JSON.stringify(info), studentId]
      );
    } catch (logErr) {
      console.error('[mail] Could not log success to DB:', logErr.message);
    }

    console.log(`[mail] sent to ${to} messageId=${info.messageId}`);
    return { ok: true };
  } catch (err) {
    console.error('[mail] send failed:', err.message);

    // Log failure to DB
    try {
      await db.query(
        'INSERT INTO mail_logs (recipient_email, subject, status, error_message, student_id) VALUES (?, ?, ?, ?, ?)',
        [to, subject, 'FAILED', err.message, studentId]
      );
    } catch (logErr) {
      console.error('[mail] Could not log failure to DB:', logErr.message);
    }

    throw err;
  }
}

module.exports = { sendMail };
