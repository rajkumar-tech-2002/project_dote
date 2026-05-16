const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');
const db = require('../config/db.config');

/**
 * Helper to format date strings
 */
const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB').replace(/\//g, '-');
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
    doc.fontSize(8).font('Times-Italic')
      .text('GENERATED ON: ' + new Date().toLocaleString(), 70, 780);
    doc.text(`PAGE ${i + 1} / ${pages.count}`, 480, 780);
  }
};

/**
 * Helper to check and add page if needed
 */
const checkPage = (doc, currentY, threshold = 720) => {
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
  doc.font('Times-Roman').fontSize(9).text(label, 70, y);
  doc.font('Times-Roman').fontSize(9).text(':', 240, y);

  let displayValue = value;
  if (label === 'DATE OF BIRTH') displayValue = formatDate(value);

  // If we are in the photo overlap zone, reduce width
  const valueWidth = y < 300 ? 160 : 280;
  doc.font('Times-Bold').fontSize(9).text(String(displayValue || '—').toUpperCase(), 260, y, { width: valueWidth });
  return y + 16;
};

/**
 * Generate Application Form PDF
 */
const generateApplicationPDF = async (student, marks) => {
  return new Promise(async (resolve, reject) => {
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

    doc.fontSize(14).font('Times-Bold').text('APPLICATION FORM FOR ADMISSION TO', 140, 50, { align: 'center', width: 350 });
    doc.fontSize(14).font('Times-Bold').text('GOVERNMENT', 140, 68, { align: 'center', width: 350 });
    doc.fontSize(14).font('Times-Bold').text('POLYTECHNIC COLLEGE 2026', 140, 86, { align: 'center', width: 350 });

    doc.fontSize(11).font('Times-Bold').text(`APPLICATION NO :`, 350, 115);
    doc.fontSize(11).font('Times-Bold').text(`${student.application_no || '—'}`, 455, 115, { underline: true });
    doc.moveTo(50, 140).lineTo(545, 140).lineWidth(1.5).stroke();

    // --- Details ---
    let y = 165;
    y = drawRow(doc, 'CANDIDATE NAME', student.student_name, y);
    y = drawRow(doc, "FATHER'S/GUARDIAN'S NAME", student.father_name, y);
    y = drawRow(doc, 'MOTHER NAME', student.mother_name, y);
    y = drawRow(doc, 'MOTHER TONGUE', student.mother_tongue, y);
    y = drawRow(doc, 'PARENT/GUARDIAN OCCUPATION', student.parent_occupation, y);
    y = drawRow(doc, 'PARENT/GUARDIAN ANNUAL INCOME', student.parent_annual_income, y);
    y = drawRow(doc, 'DATE OF BIRTH', student.dob, y);
    y = drawRow(doc, 'AGE', student.age, y);
    y = drawRow(doc, 'GENDER', student.gender, y);
    y = drawRow(doc, 'CITIZENSHIP', student.citizenship, y);
    y = drawRow(doc, 'NATIVITY', student.nativity, y);
    y = drawRow(doc, 'CIVIC NATIVE', student.civic_native, y);
    y = drawRow(doc, 'RELIGION', student.religion, y);
    y = drawRow(doc, 'COMMUNITY', student.community, y);
    y = drawRow(doc, 'CASTE', student.caste, y);
    y = drawRow(doc, 'COMMUNICATION ADDRESS', student.communication_address, y);
    y = drawRow(doc, 'PERMANENT ADDRESS', student.permanent_address, y);
    y = drawRow(doc, 'MOBILE NO', student.mobile, y);
    y = drawRow(doc, 'ALTERNATIVE MOBILE NO', student.alt_mobile, y);
    y = drawRow(doc, 'EMAIL ID', student.email, y);
    y = drawRow(doc, 'AADHAR NUMBER', student.aadhar, y);
    y = drawRow(doc, 'ARE YOU GOVERNMENT SCHOOL STUDENT', student.school_type === 'govt' ? 'YES' : 'NO', y);

    // --- Photo Box ---
    const photoX = 425;
    const photoY = 165;
    const photoW = 100;
    const photoH = 125;

    let photoPath = null;
    if (student.photo) {
      // Clean path: remove leading slashes and redundant 'uploads/' segments
      const cleanRelativePath = student.photo.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^uploads\//, '');
      photoPath = path.join(__dirname, '..', 'uploads', cleanRelativePath);
      
      if (!fs.existsSync(photoPath)) {
        const fileName = path.basename(cleanRelativePath);
        const altPath = path.join(__dirname, '..', 'uploads', student.application_no || `student-${student.id}`, 'photo', fileName);
        if (fs.existsSync(altPath)) photoPath = altPath;
      }
    }

    if (photoPath && fs.existsSync(photoPath)) {
      try {
        doc.image(photoPath, photoX, photoY, { width: photoW, height: photoH });
        doc.rect(photoX, photoY, photoW, photoH).stroke();
      } catch (e) {
        console.error('PDF Photo Error:', e);
        doc.rect(photoX, photoY, photoW, photoH).stroke();
        doc.fontSize(8).text('Photo Error', photoX + 5, photoY + 50);
      }
    } else {
      doc.rect(photoX, photoY, photoW, photoH).stroke();
      doc.fontSize(8).text('Photo Not Found', photoX + 15, photoY + 50);
    }

    // --- Special Reservation Table ---
    y += 15;
    y = checkPage(doc, y);
    doc.font('Times-Bold').fontSize(10).text('SPECIAL RESERVATION', 70, y);
    y += 15;

    const colWidth = 160;
    doc.rect(70, y, colWidth * 3, 40).stroke();
    doc.moveTo(70 + colWidth, y).lineTo(70 + colWidth, y + 40).stroke();
    doc.moveTo(70 + colWidth * 2, y).lineTo(70 + colWidth * 2, y + 40).stroke();
    doc.moveTo(70, y + 20).lineTo(70 + colWidth * 3, y + 20).stroke();

    doc.font('Times-Roman').fontSize(8);
    doc.text('Differently Abled', 75, y + 5);
    doc.text('Eminent Sports Person', 75 + colWidth, y + 5);
    doc.text('Ex-Servicemen', 75 + colWidth * 2, y + 5);

    doc.font('Times-Bold').fontSize(9);
    doc.text(String(student.differently_abled || 'NO').toUpperCase(), 75, y + 25);
    doc.text(String(student.eminent_sports || 'NO').toUpperCase(), 75 + colWidth, y + 25);
    doc.text(String(student.ex_servicemen || 'NO').toUpperCase(), 75 + colWidth * 2, y + 25);

    y += 55;

    // --- Academic Section ---
    y = checkPage(doc, y);
    doc.moveTo(50, y).lineTo(545, y).lineWidth(1).stroke();
    y += 15;
    doc.font('Times-Bold').fontSize(11).text('ACADEMIC DETAILS', 70, y);
    y += 20;

    y = drawRow(doc, 'LAST INSTITUTION NAME', student.last_institution_name, y);
    y = drawRow(doc, 'LAST INSTITUTION BOARD', student.last_institution_board, y);
    y = drawRow(doc, 'REGISTER NO', student.last_institution_register_no, y);
    y = drawRow(doc, 'MEDIUM OF INSTRUCTION', student.medium_of_instruction, y);
    y += 15;

    // --- Marks Table ---
    doc.addPage();
    y = 50; 
    doc.font('Times-Bold').fontSize(11).text('QUALIFYING MARKS', 70, y);
    y += 20;

    if (marks) {
      const type = (marks.iti === 'Yes' || marks.iti === 'yes') ? 'ITI' : ((marks.hsc === 'Yes' || marks.hsc === 'yes') ? 'HSC' : 'SSLC');
      doc.font('Times-Bold').fontSize(10).text(`QUALIFYING EXAMINATION : ${type}`, 70, y);
      y += 20;

      const prefix = type.toLowerCase();
      doc.rect(70, y, 475, 20).stroke();
      doc.moveTo(345, y).lineTo(345, y + 20).stroke();
      doc.moveTo(445, y).lineTo(445, y + 20).stroke();
      doc.font('Times-Bold').fontSize(9);
      doc.text('SUBJECT', 75, y + 5);
      doc.text('OBTAINED', 350, y + 5);
      doc.text('MAX', 450, y + 5);
      y += 20;

      let totalObtained = 0;
      for (let i = 1; i <= 10; i++) {
        const sub = marks[`${prefix}_subject${i}`];
        const mark = marks[`${prefix}_subject${i}_obtained_mark`];
        const max = marks[`${prefix}_subject${i}_max_mark`] || '100';
        if (sub && (mark !== null && mark !== undefined && mark !== '')) {
          y = checkPage(doc, y);
          doc.rect(70, y, 475, 20).stroke();
          doc.moveTo(345, y).lineTo(345, y + 20).stroke();
          doc.moveTo(445, y).lineTo(445, y + 20).stroke();
          doc.font('Times-Roman').fontSize(9).text(`${sub}`, 75, y + 5);
          doc.font('Times-Bold').text(`${mark}`, 350, y + 5);
          doc.text(`${max}`, 450, y + 5);
          totalObtained += Number(mark) || 0;
          y += 20;
        }
      }

      y += 10;
      y = checkPage(doc, y);
      doc.font('Times-Bold').fontSize(10).text(`OVERALL PERCENTAGE : ${marks[`${prefix}_percentage`] || '—'} %`, 70, y);
      doc.text(`TOTAL MARKS : ${totalObtained || '—'}`, 350, y);
      y += 30;
    }

    // --- College Choices ---
    y = checkPage(doc, y);
    doc.font('Times-Bold').fontSize(11).text('COLLEGE CHOICES', 70, y);
    y += 15;
    try {
      let choices = [];
      const rawChoices = student.college_choices;
      if (rawChoices) {
        if (typeof rawChoices === 'string') {
          if (rawChoices.startsWith('[')) {
            try {
              choices = JSON.parse(rawChoices);
            } catch (e) {
              choices = rawChoices.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
            }
          } else {
            choices = rawChoices.split(',').map(c => c.trim());
          }
        } else if (Array.isArray(rawChoices)) {
          choices = rawChoices;
        }
      }
      const filteredChoices = (choices || []).filter(Boolean).map(String);
      
      if (filteredChoices.length > 0) {
        let collegeMap = {};
        const [rows] = await db.query('SELECT ins_code, ins_name FROM institution_master WHERE ins_code IN (?)', [filteredChoices]);
        rows.forEach(r => collegeMap[String(r.ins_code)] = r.ins_name);

        filteredChoices.forEach((choice, i) => {
          y = checkPage(doc, y);
          const collegeName = collegeMap[choice] || 'N/A';
          doc.font('Times-Roman').fontSize(10).text(`${i + 1}. ${choice} - ${collegeName}`, 70, y);
          y += 15;
        });
      } else {
        doc.font('Times-Roman').fontSize(10).text('NO COLLEGES SELECTED', 70, y);
        y += 15;
      }
    } catch (e) {
      console.error('PDF College Error:', e);
      doc.font('Times-Roman').fontSize(10).text('ERROR LOADING COLLEGES', 70, y);
      y += 15;
    }

    // --- Uploaded Documents Summary (Text Only) ---
    y += 10;
    y = checkPage(doc, y);
    doc.font('Times-Bold').fontSize(11).text('UPLOADED DOCUMENTS SUMMARY', 70, y);
    y += 20;

    const docsToSummary = [
      { label: 'PHOTO', path: student.photo },
      { label: 'MARKSHEET CERTIFICATE', path: student.marksheet_certificate },
      { label: 'TRANSFER CERTIFICATE', path: student.transfer_certificate },
      { label: 'COMMUNITY CERTIFICATE', path: student.community_certificate },
      { label: 'EXPERIENCE CERTIFICATE', path: student.experience_certificate || student.experinece_certificate }
    ];

    doc.rect(70, y, 475, (docsToSummary.length * 20) + 20).stroke();
    doc.moveTo(345, y).lineTo(345, y + (docsToSummary.length * 20) + 20).stroke();
    
    doc.font('Times-Bold').fontSize(9);
    doc.text('DOCUMENT NAME', 75, y + 5);
    doc.text('STATUS', 350, y + 5);
    y += 20;
    doc.moveTo(70, y).lineTo(545, y).stroke();

    for (const d of docsToSummary) {
      doc.font('Times-Roman').fontSize(9).text(d.label, 75, y + 5);
      const isUploaded = d.path && d.path.length > 5;
      doc.font('Times-Bold').fontSize(9).fillColor(isUploaded ? 'green' : 'red').text(isUploaded ? 'UPLOADED' : 'NOT UPLOADED', 350, y + 5).fillColor('black');
      y += 20;
      doc.moveTo(70, y).lineTo(545, y).stroke();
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
    doc.fontSize(16).font('Times-Bold').text('PAYMENT RECEIPT', { align: 'center' });
    doc.fontSize(12).font('Times-Roman').text('DIRECTORATE OF TECHNICAL EDUCATION, TAMIL NADU', { align: 'center' });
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
    doc.fontSize(10).font('Times-Bold').text('Payment Verified Successfully', { align: 'center' });

    addFooter(doc);
    doc.end();
  });
};

module.exports = {
  generateApplicationPDF,
  generateReceiptPDF
};
