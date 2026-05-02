const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

/**
 * Helper to format date strings
 */
const formatDate = (dateStr) => {
  if (!dateStr) return '--';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB').replace(/\//g, '-'); // DD-MM-YYYY
  } catch (e) {
    return dateStr;
  }
};

/**
 * Helper to draw a key-value row in the PDF
 */
const drawRow = (doc, label, value, y) => {
  doc.font('Helvetica').fontSize(10).text(label, 70, y);
  doc.font('Helvetica').fontSize(10).text(':', 240, y);
  
  let displayValue = value;
  if (label === 'DATE OF BIRTH') {
    displayValue = formatDate(value);
  }

  doc.font('Helvetica-Bold').fontSize(10).text(String(displayValue || '--').toUpperCase(), 260, y, { width: 150 });
  return y + 18;
};

/**
 * Generate Application Form PDF (Professional Layout)
 */
const generateApplicationPDF = async (student, marks) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', err => reject(err));

    // --- Header ---
    const logoPath = path.join(__dirname, '..', 'assets', 'govt_logo.png');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 70, 45, { width: 60 });
    }

    doc.fontSize(14).font('Helvetica-Bold').text('APPLICATION FORM FOR ADMISSION TO', 140, 55, { align: 'center', width: 350 });
    doc.fontSize(14).font('Helvetica-Bold').text('GOVERNMENT', 140, 72, { align: 'center', width: 350 });
    doc.fontSize(14).font('Helvetica-Bold').text('POLYTECHNIC COLLEGE 2025', 140, 89, { align: 'center', width: 350 });
    
    doc.moveDown(2);
    
    // --- Application No ---
    doc.fontSize(10).font('Helvetica-Bold').text(`APPLICATION NO : ${student.application_no || '--'}`, 380, 130);
    
    doc.moveTo(50, 150).lineTo(545, 150).lineWidth(1).stroke();

    // --- Details ---
    let currentY = 170;
    
    currentY = drawRow(doc, 'CANDIDATE NAME', student.student_name, currentY);
    currentY = drawRow(doc, "FATHER'S/GUARDIAN'S NAME", student.father_name, currentY);
    currentY = drawRow(doc, 'MOTHER NAME', student.mother_name, currentY);
    currentY = drawRow(doc, 'MOTHER TONGUE', student.mother_tongue, currentY);
    currentY = drawRow(doc, 'PARENT/GUARDIAN OCCUPATION', student.parent_occupation, currentY);
    currentY = drawRow(doc, 'PARENT/GUARDIAN ANNUAL INCOME', student.parent_annual_income, currentY);
    currentY = drawRow(doc, 'DATE OF BIRTH', student.dob, currentY);
    currentY = drawRow(doc, 'AGE', student.age, currentY);
    currentY = drawRow(doc, 'GENDER', student.gender, currentY);
    currentY = drawRow(doc, 'NATIVITY', student.nativity, currentY);
    currentY = drawRow(doc, 'COMMUNITY', student.community, currentY);
    currentY = drawRow(doc, 'CASTE', student.caste, currentY);
    currentY = drawRow(doc, 'AADHAR NO', student.aadhar, currentY);
    currentY = drawRow(doc, 'MOBILE NO', student.mobile, currentY);
    currentY = drawRow(doc, 'EMAIL ID', student.email, currentY);

    // --- Photo Box ---
    doc.rect(420, 170, 90, 110).stroke();
    doc.fontSize(8).font('Helvetica').text('Photo', 450, 220);

    // --- Address Section ---
    currentY += 10;
    doc.font('Helvetica-Bold').fontSize(11).text('COMMUNICATION ADDRESS', 70, currentY);
    currentY += 15;
    doc.font('Helvetica').fontSize(10).text(student.communication_address || '--', 70, currentY, { width: 450 });
    
    currentY += 40;
    doc.font('Helvetica-Bold').fontSize(11).text('PERMANENT ADDRESS', 70, currentY);
    currentY += 15;
    doc.font('Helvetica').fontSize(10).text(student.permanent_address || '--', 70, currentY, { width: 450 });

    // --- Academic Section ---
    currentY += 40;
    doc.moveTo(50, currentY).lineTo(545, currentY).stroke();
    currentY += 10;
    doc.font('Helvetica-Bold').fontSize(11).text('ACADEMIC DETAILS', 70, currentY);
    currentY += 20;
    
    currentY = drawRow(doc, 'LAST INSTITUTION NAME', student.last_institution_name, currentY);
    currentY = drawRow(doc, 'LAST INSTITUTION BOARD', student.last_institution_board, currentY);
    currentY = drawRow(doc, 'REGISTER NO', student.last_institution_register_no, currentY);
    currentY = drawRow(doc, 'MEDIUM OF INSTRUCTION', student.medium_of_instruction, currentY);

    // --- College Choices ---
    currentY += 20;
    doc.font('Helvetica-Bold').fontSize(11).text('COLLEGE CHOICES', 70, currentY);
    currentY += 15;
    try {
      const choices = JSON.parse(student.college_choices || '[]');
      choices.filter(Boolean).forEach((choice, i) => {
        doc.font('Helvetica').fontSize(10).text(`${i + 1}. COLLEGE CODE : ${choice}`, 70, currentY);
        currentY += 15;
      });
    } catch (e) {
      doc.font('Helvetica').fontSize(10).text('NOT SELECTED', 70, currentY);
    }

    // --- Footer ---
    doc.fontSize(8).font('Helvetica-Oblique')
       .text('This is a computer generated document and does not require a signature.', 50, 780, { align: 'center' });

    doc.end();
  });
};

/**
 * Generate Payment Receipt PDF (Professional Layout)
 */
const generateReceiptPDF = async (student) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', err => reject(err));

    // --- Header ---
    const logoPath = path.join(__dirname, '..', 'assets', 'govt_logo.png');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 260, 45, { width: 70 });
    }
    
    doc.moveDown(6);
    doc.fontSize(16).font('Helvetica-Bold').text('PAYMENT RECEIPT', { align: 'center' });
    doc.fontSize(12).font('Helvetica').text('DIRECTORATE OF TECHNICAL EDUCATION, TAMIL NADU', { align: 'center' });
    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(2);

    let y = doc.y;
    y = drawRow(doc, 'APPLICATION NO', student.application_no, y);
    y = drawRow(doc, 'CANDIDATE NAME', student.student_name, y);
    y = drawRow(doc, 'PAYMENT ORDER ID', student.payment_order_id, y);
    y = drawRow(doc, 'TRANSACTION ID', student.payment_id, y);
    y = drawRow(doc, 'TRANSACTION DATE', student.payment_date, y);
    y = drawRow(doc, 'AMOUNT PAID', `Rs. ${student.payment_amount}`, y);
    y = drawRow(doc, 'STATUS', 'SUCCESSFUL', y);

    doc.moveDown(3);
    doc.fontSize(10).font('Helvetica-Bold').text('Payment Verified Successfully', { align: 'center' });

    doc.fontSize(8).font('Helvetica-Oblique')
       .text('This is a computer generated receipt and does not require a signature.', 50, 780, { align: 'center' });

    doc.end();
  });
};

module.exports = {
  generateApplicationPDF,
  generateReceiptPDF
};
