const Student = require('../models/student.model');
const Application = require('../models/application.model');
const db = require('../config/db.config');
const { sendApplicationStatusSMS } = require('../services/sms.service');
const { sendConfirmationEmail } = require('../services/notification.service');
const { generateApplicationPDF } = require('../services/pdf.service');
const path = require('path');
const fs = require('fs');

const DOC_FOLDER_MAP = {
  photo: 'photo',
  marksheet: 'marksheet',
  community: 'community',
  tc: 'tc',
  experience: 'experience',
};

const DOC_HANDLER_MAP = {
  photo: 'updatePhoto',
  marksheet: 'updateMarksheet',
  community: 'updateCommunity',
  tc: 'updateTC',
  experience: 'updateExperience',
};

const getStudentDocumentBase = (student) => {
  const raw = String(student?.application_no || '').trim();
  return raw || `student-${student?.id || 'draft'}`;
};

const detectQualifyingType = (marks) => {
  if (!marks) return '';
  if (marks.iti || marks.iti_subject1 || marks.iti_att1_register_no) return 'ITI';
  if (marks.hsc || marks.hsc_subject1 || marks.hsc_att1_register_no) return 'HSC';
  if (marks.sslc || marks.sslc_subject1 || marks.sslc_att1_register_no) return 'SSLC';
  return '';
};

const remapDocumentPathsToApplicationNo = async (studentId, oldBase, newBase) => {
  const [columns] = await db.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'student_master'`
  );
  const available = new Set(columns.map((c) => c.COLUMN_NAME));
  const trackedColumns = [
    'photo',
    'transfer_certificate',
    'marksheet_certificate',
    'qualifying_marksheet_certificate',
    'community_certificate',
    'experinece_certificate',
  ];

  const oldPrefix = `/uploads/${oldBase}/`;
  const newPrefix = `/uploads/${newBase}/`;
  const setClauses = [];
  const params = [];

  trackedColumns.forEach((column) => {
    if (!available.has(column)) return;
    setClauses.push(`${column} = CASE WHEN ${column} LIKE ? THEN REPLACE(${column}, ?, ?) ELSE ${column} END`);
    params.push(`${oldPrefix}%`, oldPrefix, newPrefix);
  });

  if (!setClauses.length) return;

  params.push(studentId);
  await db.query(`UPDATE student_master SET ${setClauses.join(', ')} WHERE id = ?`, params);
};

const getMe = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });

    const marks = await Application.findByStudentId(student.id);

    const completedSteps = [
      student.student_name && student.dob && student.gender ? 1 : 0,
      student.email && student.communication_address ? 1 : 0,
      student.father_name && student.mother_name ? 1 : 0,
      student.last_institution_board && student.last_institution_name ? 1 : 0,
      marks && (marks.sslc_att1_register_no || marks.hsc_att1_register_no || marks.iti_att1_register_no) ? 1 : 0,
      student.differently_abled !== null ? 1 : 0,
      student.college_choices ? 1 : 0,
      student.photo ? 1 : 0,
    ].filter(Boolean).length;

    res.json({
      success: true,
      student,
      marks: marks || null,
      completedSteps,
      isSubmitted: !!student.application_no,
      applicationNo: student.application_no,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

const getApplicationData = async (req, res) => {
  try {
    const student = await Student.findById(req.user.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    res.json({ success: true, student });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

const addonPaymentSuccess = async (req, res) => {
  try {
    const id = req.user.id;
    const { paymentId, orderId, amount, newColleges } = req.body;

    if (!paymentId || !orderId || !amount || !newColleges) {
      return res.status(400).json({ message: 'Missing payment details' });
    }

    await Student.appendAddonData(id, {
      newColleges,
      paymentId,
      orderId,
      amount,
      transactionType: 'Addon College Payment'
    });

    res.json({ success: true, message: 'Addon colleges updated successfully' });
  } catch (err) {
    console.error('[addonPaymentSuccess Error]', err);
    res.status(500).json({ message: err.message || 'Error updating addon colleges' });
  }
};

const saveStep = async (req, res) => {
  try {
    const step = parseInt(req.params.step);
    const id = req.user.id;
    const data = req.body;

    switch (step) {
      case 1: {
        const uniqueness = await Student.checkUniqueness({
          aadhar: data.aadhaar,
          admissionType: data.admissionType,
          excludeId: id
        });
        if (uniqueness.categoryExists) {
          return res.status(409).json({ message: 'You have already applied for this admission category.' });
        }
        await Student.updateStep1(id, data); 
        break;
      }
      case 2: {
        const uniqueness = await Student.checkUniqueness({
          mobile: data.mobile,
          email: data.email,
          excludeId: id
        });
        if (uniqueness.mobileExists) {
          return res.status(409).json({ message: 'This mobile number is already used in another application. Please use a different mobile number.' });
        }
        if (uniqueness.emailExists) {
          return res.status(409).json({ message: 'This email ID is already used in another application. Please use a different email ID.' });
        }
        await Student.updateStep2(id, data); 
        break;
      }
      case 3: await Student.updateStep3(id, data); break;
      case 4: await Student.updateStep4(id, data); break;
      case 5: await Application.upsertStep5(id, data); break;
      case 6: await Student.updateStep6(id, data); break;
      case 7: await Student.updateStep7(id, data); break;
      case 8: /* Uploads handled separately via /api/student/upload */ break;
      default: return res.status(400).json({ message: 'Invalid step' });
    }

    res.json({ success: true, message: `Step ${step} saved` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

const uploadDocument = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const id = req.user.id;
    const docType = String(req.query.docType || '').trim();
    const folder = DOC_FOLDER_MAP[docType];

    if (!folder) {
      await fs.promises.unlink(req.file.path).catch(() => { });
      return res.status(400).json({ message: 'Invalid document type' });
    }

    if (req.file.size < 145000) {
      await fs.promises.unlink(req.file.path).catch(() => { });
      return res.status(400).json({ message: `File too small (${(req.file.size / 1024).toFixed(1)} KB). Minimum 150 KB required.` });
    }

    const student = await Student.findById(id);
    if (!student) {
      await fs.promises.unlink(req.file.path).catch(() => { });
      return res.status(404).json({ message: 'Student not found' });
    }

    const marks = await Application.findByStudentId(id);

    const qualifyingType = detectQualifyingType(marks);
    if (docType === 'experience' && qualifyingType !== 'ITI') {
      await fs.promises.unlink(req.file.path).catch(() => { });
      return res.status(400).json({ message: 'Experience certificate is required only for ITI admissions' });
    }

    const baseName = getStudentDocumentBase(student);
    const finalDir = path.join(__dirname, '..', 'uploads', baseName, folder);
    await fs.promises.mkdir(finalDir, { recursive: true });

    const ext = path.extname(req.file.originalname).toLowerCase();
    const finalName = `${folder}${ext}`;
    const finalPath = path.join(finalDir, finalName);

    const existingFiles = await fs.promises.readdir(finalDir).catch(() => []);
    await Promise.all(
      existingFiles
        .filter(file => file.startsWith(folder))
        .map(file => fs.promises.unlink(path.join(finalDir, file)).catch(() => { }))
    );

    await fs.promises.rename(req.file.path, finalPath);

    const relativePath = `/uploads/${encodeURIComponent(baseName)}/${folder}/${finalName}`;
    const updateMethod = DOC_HANDLER_MAP[docType];
    try {
      await Student[updateMethod](id, relativePath);
    } catch (dbErr) {
      await fs.promises.unlink(finalPath).catch(() => { });
      if ((dbErr.code === 'ER_BAD_FIELD_ERROR' || dbErr.errno === 1054) && docType === 'experience') {
        return res.status(500).json({
          message:
            'Database is missing experience certificate column on student_master. Run: ALTER TABLE student_master ADD COLUMN experience_certificate VARCHAR(512) NULL;',
        });
      }
      throw dbErr;
    }

    res.json({ success: true, path: relativePath, filename: finalName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

const submitApplication = async (req, res) => {
  try {
    const id = req.user.id;
    const student = await Student.findById(id);

    if (!student) return res.status(404).json({ message: 'Student not found' });

    // Check if already submitted for THIS category
    // Allow re-submission for updates (logic handled in Student.submit)
    /*
    if (student.application_no) {
      return res.json({ success: true, applicationNo: student.application_no, message: 'Already submitted' });
    }
    */

    // 1. Aadhaar + Category Validation Flow
    if (student.aadhar) {
      const uniqueness = await Student.checkUniqueness({
        aadhar: student.aadhar,
        admissionType: student.admission_type,
        excludeId: id
      });

      if (uniqueness.categoryExists) {
        return res.status(409).json({
          success: false,
          message: `You have already submitted an application for ${student.admission_type}. Duplicate applications for the same category are not allowed.`
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Aadhaar number is required to submit application'
      });
    }

    // 2. Check for duplicate application (Aadhaar + Admission Type)
    // Already handled by checking student.application_no in the new architecture (since findById returns the latest for that user)
    // But let's be explicit
    /*
    const existingApp = await Student.findApplication(id, student.admission_type);
    if (existingApp && existingApp.application_no) {
      return res.status(409).json({
        success: false,
        message: `You have already submitted an application for ${student.admission_type}. Duplicate applications for the same category are not allowed.`
      });
    }
    */

    const paymentId = req.body && req.body.paymentId != null ? String(req.body.paymentId).trim() : null;
    const orderId = req.body && req.body.orderId ? String(req.body.orderId).trim() : null;
    const amount = req.body && req.body.amount ? parseFloat(req.body.amount) : 0;

    const appNo = await Student.submit(id, student.admission_type, paymentId || null, { orderId, amount });

    const draftDir = path.join(__dirname, '..', 'uploads', `student-${id}`);
    const finalDir = path.join(__dirname, '..', 'uploads', appNo);
    if (fs.existsSync(draftDir) && !fs.existsSync(finalDir)) {
      await fs.promises.rename(draftDir, finalDir).catch(() => { });
      await remapDocumentPathsToApplicationNo(id, `student-${id}`, appNo).catch(() => { });
    }

    // Trigger Notifications (Non-blocking but stable paths)
    const finalizedStudent = await Student.findById(id);
    if (finalizedStudent) {
      if (finalizedStudent.mobile) {
        sendApplicationStatusSMS(finalizedStudent.mobile, finalizedStudent.student_name, 'SUCCESS')
          .catch(err => console.error('[SMS Trigger Error]', err));
      }
      if (finalizedStudent.email) {
        const isPaid = !!(paymentId || finalizedStudent.payment_id);
        sendConfirmationEmail(finalizedStudent, isPaid)
          .catch(err => console.error('[Mail Trigger Error]', err));
      }
    }

    res.json({ success: true, applicationNo: appNo, message: 'Application submitted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * Download Professional Application PDF
 */
const downloadApplicationPDF = async (req, res) => {
  try {
    const id = req.user.id;
    const student = await Student.findById(id);
    if (!student || !student.application_no) {
      return res.status(404).json({ message: 'Application not found or not submitted yet' });
    }

    const marks = await Application.findByStudentId(student.id);
    const pdfBuffer = await generateApplicationPDF(student, marks);

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=Application_${student.application_no}.pdf`,
      'Content-Length': pdfBuffer.length,
    });

    res.send(pdfBuffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error generating PDF' });
  }
};

module.exports = { 
  getMe, 
  getApplicationData,
  saveStep, 
  uploadDocument, 
  submitApplication, 
  downloadApplicationPDF,
  addonPaymentSuccess
};
