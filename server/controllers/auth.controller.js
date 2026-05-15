const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db.config');
const Institution = require('../models/institution.model');
const Student = require('../models/student.model');
const User = require('../models/user.model');
const { sendMail } = require('../services/mail.service');
const { sendOTPviaSMS } = require('../services/sms.service');

/**
 * Helper: safely convert a DB password value to string.
 * MySQL2 can return BLOB/BINARY columns as Buffer — .toString() normalizes it.
 */
const toStr = (val) => (val ? val.toString() : null);

/** Normalize mobile for storage / lookup: last 10 digits when enough digits present, else digits-only string */
const normalizeMobile = (raw) => {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  return d.length >= 10 ? d.slice(-10) : d;
};

const findStudentByLoginIdentifier = async (identifier) => {
  const raw = String(identifier || '').trim();
  if (!raw) return null;

  if (raw.includes('@')) {
    const [[row]] = await db.query(
      'SELECT * FROM student_master WHERE email IS NOT NULL AND LOWER(TRIM(email)) = LOWER(?) LIMIT 1',
      [raw]
    );
    return row || null;
  }

  const digits = raw.replace(/\D/g, '');
  const ten = digits.length >= 10 ? digits.slice(-10) : digits;
  const candidates = [...new Set([raw, digits, ten, ten ? `91${ten}` : '', ten ? `+91${ten}` : '', ten ? `+91 ${ten}` : ''].filter(Boolean))];

  const ph = candidates.map(() => '?').join(',');
  const [[row]] = await db.query(
    `SELECT * FROM student_master WHERE mobile IS NOT NULL AND (mobile IN (${ph}) OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(mobile,''),' ',''),'-',''),'(',''),')',''),'+','') = ? OR (LENGTH(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(mobile,''),' ',''),'-',''),'(',''),')',''),'+','')) >= 10 AND RIGHT(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(mobile,''),' ',''),'-',''),'(',''),')',''),'+',''), 10) = ?)) LIMIT 1`,
    [...candidates, digits, ten]
  );
  return row || null;
};

const STUDENT_ADMISSION_TYPES = [
  'First Year',
  'First Year (Special)',
  'Lateral Entry',
  'Part Time'
];

const normalizeAdmissionType = (value) => {
  const raw = value != null ? String(value).trim() : '';
  if (raw === 'Lateral-1[12]' || raw === 'Lateral-2[ITI]' || raw === 'Lateral Entry (2nd Year)' || raw === 'lateral_entry') {
    return 'Lateral Entry';
  }
  if (raw === 'first_year') return 'First Year';
  if (raw === 'part_time') return 'Part Time';
  if (raw.includes('Renewable Energy') || raw.includes('Special')) return 'First Year (Special)';
  return raw;
};

const register = async (req, res) => {
  try {
    const { name, email, password, mobile, role, admissionType, aadhar } = req.body;

    if (!name || !password || !role) {
      return res.status(400).json({ message: 'Please provide all fields' });
    }

    const emailTrim = email != null && String(email).trim() !== '' ? String(email).trim() : null;
    const mobileRaw = mobile != null && String(mobile).trim() !== '' ? String(mobile).trim() : null;
    const mobileNorm = mobileRaw ? normalizeMobile(mobileRaw) : '';

    if (role === 'student') {
      if (!emailTrim || !mobileNorm) {
        return res.status(400).json({ message: 'Please provide both email address and mobile number' });
      }
    } else if (!emailTrim && !mobileNorm) {
      return res.status(400).json({ message: 'Please provide an email address or mobile number' });
    }

    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    if (role === 'student') {
      if (mobileNorm.length < 10) {
        return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number' });
      }
    } else if (!emailTrim && mobileNorm.length < 10) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit mobile number' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    if (role === 'student') {
      const admissionTrim = normalizeAdmissionType(admissionType);
      if (!admissionTrim || !STUDENT_ADMISSION_TYPES.includes(admissionTrim)) {
        return res.status(400).json({ message: 'Please select a valid admission category' });
      }

      // 1. Check Uniqueness (Mobile, Email, Aadhaar+Category)
      const uniqueness = await Student.checkUniqueness({
        mobile: mobileNorm,
        email: emailTrim,
        aadhar: aadhar,
        admissionType: admissionTrim
      });

      if (uniqueness.mobileExists) {
        return res.status(409).json({ message: 'This mobile number is already used in another application. Please use a different mobile number.' });
      }
      if (uniqueness.emailExists) {
        return res.status(409).json({ message: 'This email ID is already used in another application. Please use a different email ID.' });
      }
      if (uniqueness.categoryExists) {
        return res.status(409).json({ message: 'You have already applied for this admission category.' });
      }

      const emailInsert = emailTrim ? emailTrim.toLowerCase() : null;
      const mobileInsert = mobileNorm && mobileNorm.length >= 10 ? mobileNorm : null;

      // Create new student profile (Single record approach)
      const [result] = await db.query(
        'INSERT INTO student_master (student_name, email, mobile, password, role, aadhar, admission_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name, emailInsert, mobileInsert, hashedPassword, 'student', aadhar || null, admissionTrim]
      );

      const studentId = result.insertId;

      const token = jwt.sign(
        { id: studentId, role: 'student', name },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE }
      );

      return res.status(201).json({
        success: true,
        message: 'Student registered successfully',
        token,
        user: { id: studentId, name, email: emailInsert, mobile: mobileInsert, role: 'student', admissionType: admissionTrim }
      });
    } else {
      return res.status(400).json({ message: 'Registration only available for students' });
    }
  } catch (err) {
    console.error('[Register error]', err);
    res.status(500).json({ message: 'Server error', detail: err.message });
  }
};

const login = async (req, res) => {
  try {
    const { identifier, password, role } = req.body;

    if (!identifier || !password || !role) {
      return res.status(400).json({ message: 'Please provide all fields' });
    }

    let authUser = null;
    let displayName = '';

    // ─── COLLEGE ────────────────────────────────────────────────────────────
    if (role === 'college') {
      const [[college]] = await db.query(
        'SELECT * FROM institution_master WHERE ins_code = ?',
        [identifier]
      );

      if (!college) {
        return res.status(401).json({
          message: `No college found with ins_code "${identifier}"`,
        });
      }

      const storedPassword = toStr(college.password);

      if (!storedPassword) {
        return res.status(401).json({ message: 'Password not set for this college account' });
      }

      let isMatch = false;
      if (storedPassword.startsWith('$2')) {
        // bcrypt hashed
        isMatch = await bcrypt.compare(password, storedPassword);
      } else {
        // plain text
        isMatch = password.trim() === storedPassword.trim();
      }

      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      authUser = college;
      displayName = college.ins_name || college.ins_code;

      // ─── ADMIN ──────────────────────────────────────────────────────────────
    } else if (role === 'admin') {
      const [[userRecord]] = await db.query(
        'SELECT * FROM user_master WHERE user_id = ?',
        [identifier]
      );

      if (!userRecord) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      if (userRecord.role !== role) {
        return res.status(401).json({ message: `This account is not registered as ${role}` });
      }

      const storedPassword = toStr(userRecord.password);
      let isMatch = false;
      if (storedPassword && storedPassword.startsWith('$2')) {
        isMatch = await bcrypt.compare(password, storedPassword);
      } else {
        isMatch = password.trim() === (storedPassword || '').trim();
      }

      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      authUser = userRecord;
      displayName = toStr(userRecord.user_name) || identifier;

      // ─── STUDENT ────────────────────────────────────────────────────────────
    } else if (role === 'student') {
      const student = await findStudentByLoginIdentifier(identifier);

      if (!student) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const storedPassword = toStr(student.password);
      let isMatch = false;
      if (storedPassword && storedPassword.startsWith('$2')) {
        isMatch = await bcrypt.compare(password, storedPassword);
      } else {
        isMatch = password.trim() === (storedPassword || '').trim();
      }

      if (!isMatch) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      authUser = student;
      displayName = toStr(student.student_name) || identifier;

    } else {
      return res.status(400).json({ message: `Unknown role: ${role}` });
    }

    // Guard: should never be null here, but safety first
    if (!authUser) {
      return res.status(500).json({ message: 'Authentication failed unexpectedly' });
    }

    let tokenId;
    if (role === 'college') tokenId = authUser.ins_code;
    else if (role === 'admin') tokenId = authUser.user_id;
    else tokenId = authUser.id; // student: always use primary key

    const token = jwt.sign(
      { id: tokenId, role, name: displayName },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    const cookieOptions = {
      expires: new Date(Date.now() + Number(process.env.COOKIE_EXPIRE) * 24 * 60 * 60 * 1000),
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    };

    res.status(200).cookie('token', token, cookieOptions).json({
      success: true,
      role,
      user: {
        id: tokenId,
        name: displayName,
        role,
      },
    });

  } catch (err) {
    console.error('[Login error]', err);
    res.status(500).json({ message: 'Server error', detail: err.message });
  }
};

const logout = (req, res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
  });
  res.status(200).json({ success: true, message: 'Logged out successfully' });
};

/**
 * Change login password for the currently authenticated user (college / admin / student).
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const cur = String(currentPassword || '').trim();
    const next = String(newPassword || '').trim();

    if (!cur || !next) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required' });
    }

    const role = req.user.role;
    const minLen = role === 'college' ? 3 : 6;
    if (next.length < minLen) {
      return res.status(400).json({
        success: false,
        message:
          role === 'college'
            ? 'New password must be at least 3 characters'
            : 'New password must be at least 6 characters',
      });
    }
    if (cur === next) {
      return res.status(400).json({ success: false, message: 'New password must be different from the current password' });
    }

    const id = req.user.id;
    const hashedNew = await bcrypt.hash(next, 10);

    const verifyStored = async (storedPassword) => {
      const s = toStr(storedPassword);
      if (!s) return false;
      if (s.startsWith('$2')) {
        return bcrypt.compare(cur, s);
      }
      return cur === s.trim();
    };

    if (role === 'college') {
      const [[college]] = await db.query('SELECT password FROM institution_master WHERE ins_code = ? LIMIT 1', [id]);
      if (!college) {
        return res.status(404).json({ success: false, message: 'College account not found' });
      }
      const ok = await verifyStored(college.password);
      if (!ok) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect' });
      }
      await db.query('UPDATE institution_master SET password = ? WHERE ins_code = ?', [hashedNew, id]);
      return res.json({ success: true, message: 'Password updated successfully' });
    }

    if (role === 'admin') {
      const [[row]] = await db.query('SELECT password FROM user_master WHERE user_id = ? LIMIT 1', [id]);
      if (!row) {
        return res.status(404).json({ success: false, message: 'Admin account not found' });
      }
      const ok = await verifyStored(row.password);
      if (!ok) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect' });
      }
      await db.query('UPDATE user_master SET password = ? WHERE user_id = ?', [hashedNew, id]);
      return res.json({ success: true, message: 'Password updated successfully' });
    }

    if (role === 'student') {
      const [[stu]] = await db.query('SELECT password FROM student_master WHERE id = ? LIMIT 1', [id]);
      if (!stu) {
        return res.status(404).json({ success: false, message: 'Student account not found' });
      }
      const ok = await verifyStored(stu.password);
      if (!ok) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect' });
      }
      await db.query('UPDATE student_master SET password = ? WHERE id = ?', [hashedNew, id]);
      return res.json({ success: true, message: 'Password updated successfully' });
    }

    return res.status(400).json({ success: false, message: 'Unsupported role' });
  } catch (err) {
    console.error('[changePassword]', err);
    res.status(500).json({ success: false, message: 'Server error while updating password' });
  }
};

/**
 * Send OTP for Password Reset
 */
const sendOTP = async (req, res) => {
  try {
    const mobileRaw = req.body?.mobile != null ? String(req.body.mobile).trim() : '';
    const mobileNorm = normalizeMobile(mobileRaw);

    if (!mobileNorm || mobileNorm.length < 10) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit mobile number' });
    }

    // Validate mobile exists in student_master
    const [[student]] = await db.query(
      'SELECT id FROM student_master WHERE mobile IS NOT NULL AND (mobile = ? OR RIGHT(mobile, 10) = ?) LIMIT 1',
      [mobileNorm, mobileNorm]
    );

    // Generic response for Security Rule 5: Prevent Mobile Enumeration
    const genericSuccessMsg = 'If an account exists for this number, an OTP has been sent.';

    if (!student) {
      return res.status(200).json({ success: true, message: genericSuccessMsg });
    }

    // Security Rule 1: 60 Seconds Cooldown
    const [[lastRequest]] = await db.query(
      'SELECT created_at FROM password_reset_otp WHERE mobile = ? ORDER BY created_at DESC LIMIT 1',
      [mobileNorm]
    );
    if (lastRequest && (new Date() - new Date(lastRequest.created_at)) < 60000) {
      return res.status(429).json({ success: false, message: 'Please wait 60 seconds before requesting a new OTP.' });
    }

    // Security Rule 2: Max 3 OTP requests per hour
    const [[hourCount]] = await db.query(
      'SELECT COUNT(*) as count FROM password_reset_otp WHERE mobile = ? AND created_at > NOW() - INTERVAL 1 HOUR',
      [mobileNorm]
    );
    if (hourCount.count >= 3) {
      return res.status(429).json({ success: false, message: 'Hourly limit reached. Please try again later.' });
    }

    // Security Rule 3: Max 5 OTP requests per 24 hours
    const [[dayCount]] = await db.query(
      'SELECT COUNT(*) as count FROM password_reset_otp WHERE mobile = ? AND created_at > NOW() - INTERVAL 24 HOUR',
      [mobileNorm]
    );
    if (dayCount.count >= 5) {
      return res.status(429).json({ success: false, message: 'Daily limit reached. Please try again tomorrow.' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiryTime = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    // Security Rule 7: SMS Failure Handling (Send SMS before saving to DB)
    try {
      await sendOTPviaSMS(mobileNorm, otp);
    } catch (smsErr) {
      console.error('[sendOTP] SMS failed:', smsErr);
      return res.status(502).json({ success: false, message: 'Failed to deliver OTP. Please try again later.' });
    }

    // Security Rule 6: Invalidate any previous unused OTPs for this mobile
    await db.query('UPDATE password_reset_otp SET expiry_time = NOW() WHERE mobile = ? AND is_verified = FALSE AND is_used = FALSE', [mobileNorm]);

    // Store OTP
    await db.query(
      'INSERT INTO password_reset_otp (mobile, otp, expiry_time) VALUES (?, ?, ?)',
      [mobileNorm, otp, expiryTime]
    );

    res.json({ success: true, message: genericSuccessMsg });
  } catch (err) {
    console.error('[sendOTP]', err);
    res.status(500).json({ success: false, message: 'Server error while sending OTP' });
  }
};

/**
 * Verify OTP
 */
const verifyOTP = async (req, res) => {
  try {
    const { mobile, otp } = req.body;
    const mobileNorm = normalizeMobile(mobile);

    if (!mobileNorm || !otp) {
      return res.status(400).json({ success: false, message: 'Mobile and OTP are required' });
    }

    // Check OTP record
    const [[record]] = await db.query(
      'SELECT id, otp, attempts FROM password_reset_otp WHERE mobile = ? AND is_verified = FALSE AND is_used = FALSE AND expiry_time > NOW() ORDER BY created_at DESC LIMIT 1',
      [mobileNorm]
    );

    if (!record) {
      return res.status(400).json({ success: false, message: 'OTP expired or not found. Please request a new one.' });
    }

    // Security Rule 4: Max 3 wrong attempts per OTP
    if (record.attempts >= 3) {
      return res.status(400).json({ success: false, message: 'Too many failed attempts. This OTP is now invalid.' });
    }

    if (record.otp !== otp) {
      // Increment attempt count
      await db.query('UPDATE password_reset_otp SET attempts = attempts + 1 WHERE id = ?', [record.id]);
      const remaining = 2 - record.attempts;
      return res.status(400).json({
        success: false,
        message: `Invalid OTP. ${remaining > 0 ? remaining + ' attempts remaining.' : 'Last attempt!'}`
      });
    }

    // Mark as verified
    await db.query('UPDATE password_reset_otp SET is_verified = TRUE WHERE id = ?', [record.id]);

    res.json({ success: true, message: 'OTP verified successfully' });
  } catch (err) {
    console.error('[verifyOTP]', err);
    res.status(500).json({ success: false, message: 'Server error while verifying OTP' });
  }
};

/**
 * Reset Password via OTP
 */
const resetPasswordOTP = async (req, res) => {
  try {
    const { mobile, otp, newPassword, confirmPassword } = req.body;
    const mobileNorm = normalizeMobile(mobile);

    if (!mobileNorm || !otp || !newPassword || !confirmPassword) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    // Check if OTP was verified and not used
    const [[record]] = await db.query(
      'SELECT id FROM password_reset_otp WHERE mobile = ? AND otp = ? AND is_verified = TRUE AND is_used = FALSE LIMIT 1',
      [mobileNorm, otp]
    );

    if (!record) {
      return res.status(400).json({ success: false, message: 'Action not authorized. Please verify OTP first.' });
    }

    // Hash password
    const hashed = await bcrypt.hash(newPassword, 10);

    // Update student_master
    const [result] = await db.query(
      'UPDATE student_master SET password = ? WHERE mobile IS NOT NULL AND (mobile = ? OR RIGHT(mobile, 10) = ?)',
      [hashed, mobileNorm, mobileNorm]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    // Security Rule 8: Mark OTP as used to prevent replay attacks
    await db.query('UPDATE password_reset_otp SET is_used = TRUE WHERE id = ?', [record.id]);

    // Cleanup other records for this mobile to keep DB healthy
    await db.query('DELETE FROM password_reset_otp WHERE mobile = ? AND (is_used = TRUE OR expiry_time < NOW())', [mobileNorm]);

    res.json({ success: true, message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    console.error('[resetPasswordOTP]', err);
    res.status(500).json({ success: false, message: 'Server error during password reset' });
  }
};

/**
 * Fetch admission types already applied for by this Aadhaar for auto-disable in registration
 * In single-table mode, we just check the student_master record.
 */
const getStudentByAadhaar = async (req, res) => {
  try {
    const { aadhar } = req.params;
    if (!aadhar || aadhar.length !== 12) {
      return res.status(400).json({ success: false, message: 'Invalid Aadhaar number' });
    }

    const [rows] = await db.query(
      'SELECT admission_type FROM student_master WHERE aadhar = ?',
      [aadhar]
    );

    const appliedCategories = rows.map(r => r.admission_type);

    return res.json({
      success: true,
      appliedCategories
    });
  } catch (err) {
    console.error('[getStudentByAadhaar error]', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Check if email or mobile is already registered
 */
const checkAvailability = async (req, res) => {
  try {
    const { email, mobile } = req.query;
    let emailExists = false;
    let mobileExists = false;

    if (email) {
      const student = await Student.findByEmail(email.trim().toLowerCase());
      if (student) emailExists = true;
    }

    if (mobile) {
      const student = await findStudentByLoginIdentifier(mobile.trim());
      if (student) mobileExists = true;
    }

    return res.json({
      success: true,
      emailExists,
      mobileExists
    });
  } catch (err) {
    console.error('[checkAvailability error]', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

module.exports = {
  register,
  login,
  logout,
  changePassword,
  sendOTP,
  verifyOTP,
  resetPasswordOTP,
  getStudentByAadhaar,
  checkAvailability
};

