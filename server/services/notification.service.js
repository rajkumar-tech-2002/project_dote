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
      attachments
    });

    console.log(`[Notification Service] Confirmation email sent to ${student.email}`);
  } catch (error) {
    console.error(`[Notification Service] Error sending confirmation email to ${student.email}:`, error.message);
    // Don't throw, we don't want to break the main flow if email fails
  }
};

module.exports = {
  sendConfirmationEmail
};
