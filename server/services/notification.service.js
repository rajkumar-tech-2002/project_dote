const { sendMail } = require('./mail.service');
const { generateApplicationPDF, generateReceiptPDF } = require('./pdf.service');
const Application = require('../models/application.model');

/**
 * Send Application Confirmation Email
 * @param {Object} student 
 * @param {boolean} isPaid 
 */
const sendConfirmationEmail = async (student, isPaid = false) => {
  try {
    const marks = await Application.findByStudentId(student.id);
    const appPdfBuffer = await generateApplicationPDF(student, marks);
    
    const attachments = [
      {
        filename: `Application_${student.application_no || student.id}.pdf`,
        content: appPdfBuffer,
        contentType: 'application/pdf'
      }
    ];

    if (isPaid) {
      const receiptPdfBuffer = await generateReceiptPDF(student);
      attachments.push({
        filename: `PaymentReceipt_${student.application_no || student.id}.pdf`,
        content: receiptPdfBuffer,
        contentType: 'application/pdf'
      });
    }

    const subject = 'DOTE Admissions — Application Confirmation';
    
    let html = '';
    if (isPaid) {
      html = `
        <p>Dear ${student.student_name},</p>
        <p>The registration has been completed successfully.</p>
        <p>Thank you for completing your application with the Directorate of Technical Education, Tamil Nadu. We are pleased to inform you that your application has been received and your payment has been processed successfully.</p>
        <p>Please find the following documents attached to this email for your records:</p>
        <ul>
          <li>Application Form</li>
          <li>Payment Slip</li>
        </ul>
        <p>Kindly retain both documents for future reference, as they may be required during the verification process.</p>
        <p>For any queries, please contact us at <a href="mailto:isectiondote20@tndote.com">isectiondote20@tndote.com</a>.</p>
        <p>We wish you the very best in your admission process.</p>
        <p>Regards,<br/>
        DOTE Admissions Team<br/>
        Directorate of Technical Education, Tamil Nadu</p>
        <hr/>
        <p><small>This is a system-generated email. Please do not reply to this message.</small></p>
      `;
    } else {
      html = `
        <p>Dear ${student.student_name},</p>
        <p>The registration has been completed successfully.</p>
        <p>Thank you for completing your application with the Directorate of Technical Education, Tamil Nadu. We are pleased to inform you that your application has been received successfully.</p>
        <p>Please find your Application Form attached to this email for your records. Kindly retain this document for future reference, as it may be required during the verification process.</p>
        <p>For any queries, please contact us at <a href="mailto:isectiondote20@tndote.com">isectiondote20@tndote.com</a>.</p>
        <p>We wish you the very best in your admission process.</p>
        <p>Regards,<br/>
        DOTE Admissions Team<br/>
        Directorate of Technical Education, Tamil Nadu</p>
        <hr/>
        <p><small>This is a system-generated email. Please do not reply to this message.</small></p>
      `;
    }

    await sendMail({
      to: student.email,
      subject,
      html,
      attachments,
      studentId: student.id
    });

    console.log(`[Notification Service] Confirmation email sent to ${student.email}`);
  } catch (error) {
    console.error(`[Notification Service] Error sending confirmation email to ${student.email}:`, error.message);
    // Don't throw, we don't want to break the main flow if email fails
  }
};

/**
 * Send Application Status Change Email (when college approves/rejects)
 * @param {Object} student
 * @param {string} status - 'Approved' | 'Rejected' | 'Pending'
 */
const sendStatusChangeEmail = async (student, status) => {
  try {
    if (!student.email) return;

    const statusConfig = {
      Approved: {
        subject: 'DOTE Admissions — Application Approved',
        color: '#10b981',
        label: 'Approved',
        body: `We are pleased to inform you that your application (<strong>${student.application_no}</strong>) has been <strong style="color:#10b981;">approved</strong> by the college. Please await further instructions regarding the admission process.`
      },
      Rejected: {
        subject: 'DOTE Admissions — Application Status Update',
        color: '#ef4444',
        label: 'Rejected',
        body: `We regret to inform you that your application (<strong>${student.application_no}</strong>) has been <strong style="color:#ef4444;">rejected</strong>. For further queries, please contact the Directorate of Technical Education.`
      },
      Pending: {
        subject: 'DOTE Admissions — Application Under Review',
        color: '#f59e0b',
        label: 'Under Review',
        body: `Your application (<strong>${student.application_no}</strong>) is currently <strong style="color:#f59e0b;">under review</strong>. We will notify you once a decision has been made.`
      }
    };

    const cfg = statusConfig[status];
    if (!cfg) return;

    const html = `
      <div style="font-family:Inter,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#1e3a8a;padding:24px 32px;">
          <h1 style="color:#fff;margin:0;font-size:20px;font-weight:800;letter-spacing:-0.5px;">Directorate of Technical Education</h1>
          <p style="color:#93c5fd;margin:4px 0 0;font-size:13px;">Government of Tamil Nadu — Admission Portal</p>
        </div>
        <div style="padding:32px;">
          <p style="font-size:15px;color:#334155;">Dear <strong>${student.student_name}</strong>,</p>
          <p style="font-size:15px;color:#334155;line-height:1.6;">${cfg.body}</p>
          <div style="margin:24px 0;padding:16px;background:#f8fafc;border-left:4px solid ${cfg.color};border-radius:0 8px 8px 0;">
            <p style="margin:0;font-size:13px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.1em;">Application Status</p>
            <p style="margin:4px 0 0;font-size:22px;font-weight:800;color:${cfg.color};">${cfg.label}</p>
          </div>
          <p style="font-size:14px;color:#64748b;line-height:1.6;">For any queries, please contact us at <a href="mailto:isectiondote20@tndote.com" style="color:#2563eb;">isectiondote20@tndote.com</a>.</p>
          <p style="font-size:14px;color:#334155;margin-top:24px;">Regards,<br/><strong>DOTE Admissions Team</strong><br/>Directorate of Technical Education, Tamil Nadu</p>
        </div>
        <div style="background:#f8fafc;padding:16px 32px;border-top:1px solid #e2e8f0;">
          <p style="margin:0;font-size:11px;color:#94a3b8;">This is a system-generated email. Please do not reply to this message.</p>
        </div>
      </div>
    `;

    await sendMail({ to: student.email, subject: cfg.subject, html, studentId: student.id });
    console.log(`[Notification Service] Status change email (${status}) sent to ${student.email}`);
  } catch (error) {
    console.error(`[Notification Service] Error sending status change email:`, error.message);
  }
};

module.exports = {
  sendConfirmationEmail,
  sendStatusChangeEmail
};
