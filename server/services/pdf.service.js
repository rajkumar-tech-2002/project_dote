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
 * Helper to add footer to all pages
 */
const addFooter = (doc) => {
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fontSize(8).font('Helvetica-Oblique')
       .text('This is a computer generated document and does not require a signature.', 50, 780, { align: 'center' });
    doc.text(`Page ${i + 1} of ${pages.count}`, 50, 790, { align: 'center' });
  }
};

/**
 * Helper to check and add page if needed
 */
const checkPage = (doc, currentY, threshold = 750) => {
  if (currentY > threshold) {
    doc.addPage();
    return 50; // New Y
  }
  return currentY;
};

/**
 * Helper to draw a key-value row
 */
const drawRow = (doc, label, value, y) => {
  doc.font('Helvetica').fontSize(10).text(label, 70, y);
  doc.font('Helvetica').fontSize(10).text(':', 240, y);
  
  let displayValue = value;
  if (label === 'DATE OF BIRTH') displayValue = formatDate(value);

  doc.font('Helvetica-Bold').fontSize(10).text(String(displayValue || '--').toUpperCase(), 260, y, { width: 280 });
  return y + 18;
};

/**
 * Generate Application Form PDF
 */
const generateApplicationPDF = async (student, marks) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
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
    
    doc.fontSize(10).font('Helvetica-Bold').text(`APPLICATION NO : ${student.application_no || '--'}`, 380, 130);
    doc.moveTo(50, 150).lineTo(545, 150).lineWidth(1).stroke();

    // --- Details ---
    let y = 170;
    y = drawRow(doc, 'CANDIDATE NAME', student.student_name, y);
    y = drawRow(doc, "FATHER'S/GUARDIAN'S NAME", student.father_name, y);
    y = drawRow(doc, 'MOTHER NAME', student.mother_name, y);
    y = drawRow(doc, 'MOTHER TONGUE', student.mother_tongue, y);
    y = drawRow(doc, 'PARENT/GUARDIAN OCCUPATION', student.parent_occupation, y);
    y = drawRow(doc, 'PARENT/GUARDIAN ANNUAL INCOME', student.parent_annual_income, y);
    y = drawRow(doc, 'DATE OF BIRTH', student.dob, y);
    y = drawRow(doc, 'AGE', student.age, y);
    y = drawRow(doc, 'GENDER', student.gender, y);
    y = drawRow(doc, 'NATIVITY', student.nativity, y);
    y = drawRow(doc, 'COMMUNITY', student.community, y);
    y = drawRow(doc, 'CASTE', student.caste, y);
    y = drawRow(doc, 'AADHAR NO', student.aadhar, y);
    y = drawRow(doc, 'MOBILE NO', student.mobile, y);
    y = drawRow(doc, 'EMAIL ID', student.email, y);

    // --- Photo Box ---
    doc.rect(420, 170, 90, 110).stroke();
    doc.fontSize(8).font('Helvetica').text('Photo', 450, 220);

    y += 10;
    y = checkPage(doc, y);
    doc.font('Helvetica-Bold').fontSize(11).text('COMMUNICATION ADDRESS', 70, y);
    y += 15;
    doc.font('Helvetica').fontSize(10).text(student.communication_address || '--', 70, y, { width: 450 });
    y += 40;
    
    y = checkPage(doc, y);
    doc.font('Helvetica-Bold').fontSize(11).text('PERMANENT ADDRESS', 70, y);
    y += 15;
    doc.font('Helvetica').fontSize(10).text(student.permanent_address || '--', 70, y, { width: 450 });
    y += 40;

    // --- Academic Section ---
    y = checkPage(doc, y);
    doc.moveTo(50, y).lineTo(545, y).stroke();
    y += 15;
    doc.font('Helvetica-Bold').fontSize(11).text('ACADEMIC DETAILS', 70, y);
    y += 20;
    
    y = drawRow(doc, 'LAST INSTITUTION NAME', student.last_institution_name, y);
    y = drawRow(doc, 'LAST INSTITUTION BOARD', student.last_institution_board, y);
    y = drawRow(doc, 'REGISTER NO', student.last_institution_register_no, y);
    y = drawRow(doc, 'MEDIUM OF INSTRUCTION', student.medium_of_instruction, y);
    y += 15;

    // --- Marks Table ---
    y = checkPage(doc, y);
    doc.font('Helvetica-Bold').fontSize(11).text('QUALIFYING MARKS', 70, y);
    y += 20;
    
    if (marks) {
      const type = (marks.hsc === 'Yes' || marks.hsc === 'yes') ? 'HSC' : (marks.sslc === 'Yes' ? 'SSLC' : 'ITI');
      doc.font('Helvetica-Bold').fontSize(10).text(`Type: ${type}`, 70, y);
      y += 15;
      
      const prefix = type.toLowerCase();
      for(let i=1; i<=6; i++) {
        const sub = marks[`${prefix}_subject${i}`];
        const mark = marks[`${prefix}_subject${i}_obtained_mark`];
        const max = marks[`${prefix}_subject${i}_max_mark`] || '100';
        if (sub) {
          y = checkPage(doc, y);
          doc.font('Helvetica').fontSize(10).text(`${sub}`, 70, y);
          doc.font('Helvetica-Bold').text(`${mark} / ${max}`, 400, y);
          y += 15;
        }
      }
      
      y += 10;
      y = checkPage(doc, y);
      doc.font('Helvetica-Bold').fontSize(10).text(`Percentage: ${marks[`${prefix}_percentage`] || '--'}%`, 70, y);
      doc.text(`Cutoff: ${marks[`${prefix}_cutoff`] || '--'}`, 400, y);
      y += 20;
    }

    // --- College Choices ---
    y = checkPage(doc, y);
    doc.font('Helvetica-Bold').fontSize(11).text('COLLEGE CHOICES', 70, y);
    y += 15;
    try {
      const choices = JSON.parse(student.college_choices || '[]');
      choices.filter(Boolean).forEach((choice, i) => {
        y = checkPage(doc, y);
        doc.font('Helvetica').fontSize(10).text(`${i + 1}. COLLEGE CODE : ${choice}`, 70, y);
        y += 15;
      });
    } catch (e) {
      doc.font('Helvetica').fontSize(10).text('NOT SELECTED', 70, y);
    }

    addFooter(doc);
    doc.end();
  });
};

/**
 * Generate Payment Receipt PDF
 */
const generateReceiptPDF = async (student) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', err => reject(err));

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

    addFooter(doc);
    doc.end();
  });
};

module.exports = {
  generateApplicationPDF,
  generateReceiptPDF
};
