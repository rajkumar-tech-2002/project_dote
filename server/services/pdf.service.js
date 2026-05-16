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
 * Helper to format datetime strings
 */
const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('en-GB', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    }).replace(/\//g, '-');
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
 * Draw a table section header
 */
const drawSectionHeader = (doc, title, y, colSpan = 475) => {
  y = checkPage(doc, y, 700);
  doc.rect(70, y, colSpan, 20).fillAndStroke('#f8f8f8', 'black');
  doc.fillColor('black').font('Times-Bold').fontSize(10).text(title, 75, y + 5, { width: colSpan - 10 });
  return y + 20;
};

/**
 * Draw a 2-column data row in a table
 */
const drawTableRow2 = (doc, label, value, y, labelW = 237, valueW = 238) => {
  const totalW = labelW + valueW;
  const h = 18;
  y = checkPage(doc, y);
  doc.rect(70, y, labelW, h).stroke();
  doc.rect(70 + labelW, y, valueW, h).stroke();
  doc.font('Times-Italic').fontSize(8).fillColor('#444').text(label, 75, y + 5, { width: labelW - 10 });
  doc.font('Times-Bold').fontSize(8).fillColor('black').text(String(value || '—').toUpperCase(), 75 + labelW, y + 5, { width: valueW - 10 });
  return y + h;
};

/**
 * Draw a 3-column data row
 */
const drawTableRow3 = (doc, c1, c2, c3, y, isHeader = false) => {
  const w1 = 159, w2 = 158, w3 = 158;
  const h = isHeader ? 18 : 18;
  y = checkPage(doc, y);
  doc.rect(70, y, w1, h).stroke();
  doc.rect(70 + w1, y, w2, h).stroke();
  doc.rect(70 + w1 + w2, y, w3, h).stroke();
  const font = isHeader ? 'Times-Italic' : 'Times-Bold';
  const sz = isHeader ? 8 : 8;
  doc.font(font).fontSize(sz).fillColor('black');
  doc.text(String(c1 || '—').toUpperCase(), 75, y + 5, { width: w1 - 10 });
  doc.text(String(c2 || '—').toUpperCase(), 75 + w1, y + 5, { width: w2 - 10 });
  doc.text(String(c3 || '—').toUpperCase(), 75 + w1 + w2, y + 5, { width: w3 - 10 });
  return y + h;
};

/**
 * Parse study details from comma-separated fields
 */
const parseStudyDetails = (student) => {
  if (!student.standard_studied) return [];
  const standards = student.standard_studied.split(',');
  const schools = (student.standard_school_name || '').split(',');
  const years = (student.standard_yop || '').split(',');
  const districts = (student.standard_district || '').split(',');
  const states = (student.standard_state || '').split(',');

  return standards.map((std, i) => ({
    standard: std.trim(),
    school: (schools[i] || '').trim(),
    year: (years[i] || '').trim(),
    district: (districts[i] || '').trim(),
    state: (states[i] || '').trim()
  }));
};

/**
 * Get qualifying type from marks
 */
const getQualifyingType = (marks) => {
  if (!marks) return 'sslc';
  if (marks.iti === 'Yes' || marks.iti === 'yes') return 'iti';
  if (marks.hsc === 'Yes' || marks.hsc === 'yes') return 'hsc';
  return 'sslc';
};

/**
 * Generate Application Form PDF — Matches Admin/College ApplicationReport format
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

    // --- Personal Details ---
    let y = 165;
    y = drawRow(doc, 'CANDIDATE NAME', student.student_name, y);
    y = drawRow(doc, "FATHER'S/GUARDIAN'S NAME", student.father_name, y);
    y = drawRow(doc, 'MOTHER NAME', student.mother_name, y);
    y = drawRow(doc, 'MOTHER TONGUE', student.mother_tongue, y);
    y = drawRow(doc, 'PARENT/GUARDIAN OCCUPATION', student.parent_occupation, y);
    y = drawRow(doc, 'PARENT/GUARDIAN ANNUAL INCOME', student.parent_annual_income ? `LESS THAN ${student.parent_annual_income}` : '', y);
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
    y = drawRow(doc, 'PERMANENT ADDRESS', student.permanent_address || student.communication_address, y);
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

    // ── SPECIAL RESERVATION TABLE ──
    y += 15;
    y = drawSectionHeader(doc, 'SPECIAL RESERVATION', y);
    y = drawTableRow3(doc, 'Differently Abled', 'Eminent Sports Person', 'Ex-Servicemen', y, true);
    y = drawTableRow3(doc, student.differently_abled || 'NO', student.eminent_sports || 'NO', student.ex_servicemen || 'NO', y);

    // ── CIVIC INFORMATION TABLE ──
    y += 10;
    y = drawSectionHeader(doc, 'CIVIC INFORMATION', y);
    y = drawTableRow3(doc, 'Mother Tongue', 'Medium Of Instruction', 'Parent Occupation', y, true);
    y = drawTableRow3(doc, student.mother_tongue, student.medium_of_instruction, student.parent_occupation, y);
    y = drawTableRow3(doc, 'Civic Native', 'Civic School', 'Nativity', y, true);
    y = drawTableRow3(doc, student.civic_native, student.civic_school_type, student.nativity, y);

    // ── DETAILS OF INSTITUTE LAST STUDIED ──
    y += 10;
    y = drawSectionHeader(doc, 'DETAILS OF INSTITUTE LAST STUDIED', y);
    y = drawTableRow2(doc, 'Name of the Institute', student.last_institution_name, y);
    y = drawTableRow2(doc, 'District', student.last_institution_district, y);
    y = drawTableRow2(doc, 'Register No.', student.last_institution_register_no, y);
    y = drawTableRow2(doc, 'EMIS No.', student.last_institution_emis_no, y);
    y = drawTableRow2(doc, 'Board', student.last_institution_board, y);

    // ── STUDY DETAILS ──
    const studyDetails = parseStudyDetails(student);
    if (studyDetails.length > 0) {
      y += 10;
      y = drawSectionHeader(doc, 'STUDY DETAILS', y);
      // Header row
      y = checkPage(doc, y);
      const sw = [80, 155, 80, 80, 80];
      const sheaders = ['STANDARD', 'SCHOOL NAME', 'YEAR', 'DISTRICT', 'STATE'];
      let sx = 70;
      for (let i = 0; i < 5; i++) {
        doc.rect(sx, y, sw[i], 18).stroke();
        doc.font('Times-Bold').fontSize(7).text(sheaders[i], sx + 3, y + 5, { width: sw[i] - 6 });
        sx += sw[i];
      }
      y += 18;

      for (const edu of studyDetails) {
        y = checkPage(doc, y);
        sx = 70;
        const vals = [edu.standard, edu.school, edu.year, edu.district, edu.state];
        for (let i = 0; i < 5; i++) {
          doc.rect(sx, y, sw[i], 18).stroke();
          doc.font('Times-Roman').fontSize(7).text(String(vals[i] || '—').toUpperCase(), sx + 3, y + 5, { width: sw[i] - 6 });
          sx += sw[i];
        }
        y += 18;
      }
    }

    // ── MARKS OBTAINED IN QUALIFYING EXAMINATION ──
    doc.addPage();
    y = 50;
    const qType = getQualifyingType(marks);
    const qPrefix = qType.toLowerCase();

    y = drawSectionHeader(doc, `MARKS OBTAINED IN QUALIFYING EXAMINATION (${qType.toUpperCase()})`, y);

    if (marks) {
      // Header
      y = checkPage(doc, y);
      doc.rect(70, y, 275, 20).stroke();
      doc.rect(345, y, 100, 20).stroke();
      doc.rect(445, y, 100, 20).stroke();
      doc.font('Times-Bold').fontSize(9);
      doc.text('SUBJECT', 75, y + 5);
      doc.text('MARKS OBTAINED', 350, y + 5);
      doc.text('MAXIMUM MARKS', 450, y + 5);
      y += 20;

      let totalObtained = 0;
      let totalMax = 0;
      for (let i = 1; i <= 10; i++) {
        const sub = marks[`${qPrefix}_subject${i}`];
        const mark = marks[`${qPrefix}_subject${i}_obtained_mark`];
        const max = marks[`${qPrefix}_subject${i}_max_mark`] || '100';
        if (sub && (mark !== null && mark !== undefined && mark !== '')) {
          y = checkPage(doc, y);
          doc.rect(70, y, 275, 20).stroke();
          doc.rect(345, y, 100, 20).stroke();
          doc.rect(445, y, 100, 20).stroke();
          doc.font('Times-Roman').fontSize(9).text(`${sub}`, 75, y + 5, { width: 265 });
          doc.font('Times-Bold').text(`${mark}`, 355, y + 5);
          doc.text(`${max}`, 455, y + 5);
          totalObtained += Number(mark) || 0;
          totalMax += Number(max) || 0;
          y += 20;
        }
      }

      // Grand Total row
      y = checkPage(doc, y);
      doc.rect(70, y, 275, 20).fillAndStroke('#f0f0f0', 'black');
      doc.rect(345, y, 100, 20).fillAndStroke('#f0f0f0', 'black');
      doc.rect(445, y, 100, 20).fillAndStroke('#f0f0f0', 'black');
      doc.fillColor('black').font('Times-Bold').fontSize(9);
      doc.text('GRAND TOTAL', 75, y + 5);
      doc.text(`${marks[`${qPrefix}_total_obtained_mark`] || totalObtained || '0'}`, 355, y + 5);
      doc.text(`${marks[`${qPrefix}_total_mark`] || totalMax || '0'}`, 455, y + 5);
      y += 25;

      // Percentage
      const pct = marks[`${qPrefix}_percentage`];
      if (pct) {
        y = checkPage(doc, y);
        doc.font('Times-Bold').fontSize(10).text(`OVERALL PERCENTAGE : ${pct} %`, 70, y);
        y += 20;
      }
    } else {
      doc.font('Times-Roman').fontSize(10).text('NO MARKS DATA AVAILABLE', 70, y + 5);
      y += 25;
    }

    // ── COLLEGE CHOICES ──
    y += 10;
    y = checkPage(doc, y);
    y = drawSectionHeader(doc, 'COLLEGE DETAILS', y);

    // Header
    y = checkPage(doc, y);
    doc.rect(70, y, 60, 18).stroke();
    doc.rect(130, y, 415, 18).stroke();
    doc.font('Times-Bold').fontSize(8);
    doc.text('CHOICES', 75, y + 5);
    doc.text('COLLEGE SELECTED', 135, y + 5);
    y += 18;

    try {
      let choices = [];
      const rawChoices = student.college_choices;
      if (rawChoices) {
        if (typeof rawChoices === 'string') {
          if (rawChoices.startsWith('[')) {
            try { choices = JSON.parse(rawChoices); } catch (e) {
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
        const [rows] = await db.query('SELECT ins_code, ins_name, ins_city FROM institution_master WHERE ins_code IN (?)', [filteredChoices]);
        rows.forEach(r => { collegeMap[String(r.ins_code)] = { name: r.ins_name, city: r.ins_city }; });

        filteredChoices.forEach((choice, i) => {
          y = checkPage(doc, y);
          const col = collegeMap[choice];
          const collegeName = col ? `${choice} - ${col.name}${col.city ? `, ${col.city}` : ''}` : `${choice} - N/A`;
          doc.rect(70, y, 60, 18).stroke();
          doc.rect(130, y, 415, 18).stroke();
          doc.font('Times-Roman').fontSize(8).text(`${i + 1}`, 85, y + 5);
          doc.font('Times-Bold').fontSize(8).text(collegeName.toUpperCase(), 135, y + 5, { width: 405 });
          y += 18;
        });
      } else {
        doc.rect(70, y, 475, 18).stroke();
        doc.font('Times-Italic').fontSize(9).text('No choices selected', 75, y + 5);
        y += 18;
      }
    } catch (e) {
      console.error('PDF College Error:', e);
      doc.font('Times-Roman').fontSize(10).text('ERROR LOADING COLLEGES', 70, y);
      y += 15;
    }

    // Hostel / Women's Choice
    y += 10;
    y = checkPage(doc, y);
    doc.font('Times-Roman').fontSize(10).text('Hostel Facility Needed', 70, y);
    doc.font('Times-Bold').text(':', 260, y);
    doc.font('Times-Bold').text(String(student.hostel_choice || 'no').toUpperCase(), 280, y);
    y += 16;
    doc.font('Times-Roman').fontSize(10).text("Women's Only", 70, y);
    doc.font('Times-Bold').text(':', 260, y);
    doc.font('Times-Bold').text(String(student.womens_choice || 'no').toUpperCase(), 280, y);
    y += 20;

    // ── UPLOADED DOCUMENTS SUMMARY ──
    y += 10;
    y = checkPage(doc, y);
    y = drawSectionHeader(doc, 'UPLOADED DOCUMENTS SUMMARY', y);

    const docsToSummary = [
      { label: 'PHOTO', path: student.photo },
      { label: 'MARKSHEET CERTIFICATE', path: student.marksheet_certificate },
      { label: 'TRANSFER CERTIFICATE', path: student.transfer_certificate },
      { label: 'COMMUNITY CERTIFICATE', path: student.community_certificate },
      { label: 'EXPERIENCE CERTIFICATE', path: student.experience_certificate || student.experinece_certificate }
    ];

    // Header
    y = checkPage(doc, y);
    doc.rect(70, y, 237, 18).stroke();
    doc.rect(307, y, 238, 18).stroke();
    doc.font('Times-Bold').fontSize(9);
    doc.text('DOCUMENT NAME', 75, y + 5);
    doc.text('STATUS', 312, y + 5);
    y += 18;

    for (const d of docsToSummary) {
      y = checkPage(doc, y);
      doc.rect(70, y, 237, 18).stroke();
      doc.rect(307, y, 238, 18).stroke();
      doc.font('Times-Roman').fontSize(9).text(d.label, 75, y + 5);
      const isUploaded = d.path && d.path.length > 5;
      doc.font('Times-Bold').fontSize(9).fillColor(isUploaded ? 'green' : 'red').text(isUploaded ? 'UPLOADED' : 'NOT UPLOADED', 312, y + 5).fillColor('black');
      y += 18;
    }

    // ── PAYMENT RECEIPT ──
    if (student.payment_id || student.payment_order_id || student.payment_amount) {
      y += 15;
      y = checkPage(doc, y);
      y = drawSectionHeader(doc, 'PAYMENT RECEIPT', y);
      y = drawTableRow2(doc, 'APPLICATION NO', student.application_no, y);
      y = drawTableRow2(doc, 'CANDIDATE NAME', student.student_name, y);
      y = drawTableRow2(doc, 'PAYMENT REQ. ID', student.payment_order_id, y);
      y = drawTableRow2(doc, 'TRANSACTION ID', student.payment_id, y);
      y = drawTableRow2(doc, 'TRANSACTION TIME', formatDateTime(student.payment_date), y);
      y = drawTableRow2(doc, 'TRANSACTION AMOUNT', student.payment_amount ? `Rs. ${parseFloat(student.payment_amount).toFixed(2)}` : 'Rs. 0.00', y);

      y += 10;
      y = checkPage(doc, y);
      doc.font('Times-Italic').fontSize(8).fillColor('#555')
        .text('The validity of this receipt is subject to realization of the amount in the POLYTECHNIC CENTRE Account. This is a computer generated receipt and requires no signature. All kinds of refunds will be processed only by The Office of Secretary, POLYTECHNIC CENTRE, after notification in the POLYTECHNIC CENTRE portal.', 70, y, { width: 475 })
        .fillColor('black');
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
    y = drawRow(doc, 'TRANSACTION DATE', formatDateTime(student.payment_date), y);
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
