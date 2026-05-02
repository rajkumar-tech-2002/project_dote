const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Generate Application Form PDF
 * @param {Object} student 
 * @param {Object} marks 
 * @returns {Promise<Buffer>}
 */
const generateApplicationPDF = async (student, marks) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', err => reject(err));

    // --- Header ---
    doc.fontSize(16).text('DIRECTORATE OF TECHNICAL EDUCATION, TAMIL NADU', { align: 'center' });
    doc.fontSize(14).text('APPLICATION FORM FOR ADMISSION TO GOVERNMENT POLYTECHNIC COLLEGE 2025', { align: 'center' });
    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();

    // --- Application No ---
    doc.fontSize(12).font('Helvetica-Bold').text(`APPLICATION NO: ${student.application_no || '--'}`, { align: 'right' });
    doc.moveDown();

    // --- Basic Details ---
    doc.fontSize(12).font('Helvetica-Bold').text('BASIC DETAILS');
    doc.moveDown(0.5);
    
    const basicDetails = [
      ['Candidate Name', student.student_name],
      ['Father/Guardian Name', student.father_name],
      ['Mother Name', student.mother_name],
      ['Date of Birth', student.dob],
      ['Gender', student.gender],
      ['Community', student.community],
      ['Caste', student.caste],
      ['Mobile No', student.mobile],
      ['Email ID', student.email],
      ['Aadhar Number', student.aadhar],
      ['Admission Type', student.admission_type]
    ];

    basicDetails.forEach(([label, value]) => {
      doc.font('Helvetica').fontSize(10).text(`${label}: `, { continued: true })
         .font('Helvetica-Bold').text(value || '--');
    });

    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();

    // --- Academic Details ---
    doc.fontSize(12).font('Helvetica-Bold').text('ACADEMIC DETAILS');
    doc.moveDown(0.5);
    
    doc.font('Helvetica').fontSize(10).text(`Last Institution: ${student.last_institution_name || '--'}`);
    doc.text(`Register No: ${student.last_institution_register_no || '--'}`);
    doc.text(`Board: ${student.last_institution_board || '--'}`);
    
    if (marks) {
      doc.moveDown(0.5);
      doc.text('Qualifying Marks:');
      // Simple summary of marks
      const qPrefix = student.admission_type === 'First Year' ? 'sslc' : 'hsc';
      const total = marks[`${qPrefix}_total_obtained_mark`];
      const max = marks[`${qPrefix}_total_mark`];
      doc.font('Helvetica-Bold').text(`Total Marks: ${total || 0} / ${max || 0}`);
    }

    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();

    // --- Preferences ---
    doc.fontSize(12).font('Helvetica-Bold').text('COLLEGE PREFERENCES');
    doc.moveDown(0.5);
    
    try {
      const prefs = student.college_choices ? JSON.parse(student.college_choices) : [];
      prefs.forEach((code, idx) => {
        doc.font('Helvetica').fontSize(10).text(`${idx + 1}. College Code: ${code}`);
      });
    } catch (e) {
      doc.font('Helvetica').fontSize(10).text('No preferences recorded.');
    }

    // --- Footer ---
    doc.fontSize(8).font('Helvetica-Oblique')
       .text('This is a computer generated document and does not require a signature.', 50, 750, { align: 'center' });

    doc.end();
  });
};

/**
 * Generate Payment Receipt PDF
 * @param {Object} student 
 * @returns {Promise<Buffer>}
 */
const generateReceiptPDF = async (student) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', err => reject(err));

    doc.fontSize(16).text('PAYMENT RECEIPT', { align: 'center' });
    doc.fontSize(12).text('DIRECTORATE OF TECHNICAL EDUCATION, TAMIL NADU', { align: 'center' });
    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();

    const rows = [
      ['Application No', student.application_no],
      ['Candidate Name', student.student_name],
      ['Payment Request ID', student.payment_order_id],
      ['Transaction ID', student.payment_id],
      ['Transaction Date', student.payment_date],
      ['Amount Paid', `Rs. ${student.payment_amount}`]
    ];

    rows.forEach(([label, value]) => {
      doc.font('Helvetica').fontSize(11).text(`${label}: `, { continued: true })
         .font('Helvetica-Bold').text(value || '--');
      doc.moveDown(0.5);
    });

    doc.moveDown();
    doc.fontSize(10).font('Helvetica').text('Status: SUCCESSFUL', { align: 'center' });
    
    doc.fontSize(8).font('Helvetica-Oblique')
       .text('This is a computer generated receipt and does not require a signature.', 50, 750, { align: 'center' });

    doc.end();
  });
};

module.exports = {
  generateApplicationPDF,
  generateReceiptPDF
};
