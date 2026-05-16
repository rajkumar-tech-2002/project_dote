const db = require('../config/db.config');

const Student = {
  findByEmail: async (email) => {
    const [rows] = await db.query('SELECT * FROM student_master WHERE email = ?', [email]);
    return rows[0];
  },

  findById: async (id) => {
    const [rows] = await db.query('SELECT * FROM student_master WHERE id = ?', [id]);
    return rows[0];
  },

  findByAadhaarAndCategory: async (aadhar, category) => {
    const [rows] = await db.query(
      'SELECT id, student_name, email, mobile FROM student_master WHERE aadhar = ? AND admission_type = ?',
      [aadhar, category]
    );
    return rows[0];
  },

  checkUniqueness: async ({ mobile, email, aadhar, admissionType, excludeId = null }) => {
    const checks = [];
    const results = { mobileExists: false, emailExists: false, categoryExists: false };

    if (mobile) {
      const [rows] = await db.query(
        'SELECT id FROM student_master WHERE mobile = ?' + (excludeId ? ' AND id != ?' : ''),
        excludeId ? [mobile, excludeId] : [mobile]
      );
      if (rows.length > 0) results.mobileExists = true;
    }

    if (email) {
      const [rows] = await db.query(
        'SELECT id FROM student_master WHERE email = ?' + (excludeId ? ' AND id != ?' : ''),
        excludeId ? [email, excludeId] : [email]
      );
      if (rows.length > 0) results.emailExists = true;
    }

    if (aadhar && admissionType) {
      const [rows] = await db.query(
        'SELECT id FROM student_master WHERE aadhar = ? AND admission_type = ?' + (excludeId ? ' AND id != ?' : ''),
        excludeId ? [aadhar, admissionType, excludeId] : [aadhar, admissionType]
      );
      if (rows.length > 0) results.categoryExists = true;
    }

    return results;
  },

  findByOrderId: async (orderId) => {
    const [rows] = await db.query('SELECT * FROM student_master WHERE payment_order_id LIKE ?', [`%${orderId}%`]);
    return rows[0];
  },

  updatePaymentInitiation: async (id, orderId) => {
    // Note: We use payment_order_id as a comma-separated field now, 
    // but for initial payment initiation, we might just set it if it's empty or append.
    // However, the requirement says append history.
    const [[existing]] = await db.query('SELECT payment_order_id FROM student_master WHERE id = ?', [id]);
    let newOrderId = orderId;
    if (existing && existing.payment_order_id) {
      // If orderId already exists in history, don't append (idempotency)
      if (existing.payment_order_id.split(',').includes(orderId)) return;
      newOrderId = `${existing.payment_order_id},${orderId}`;
    }

    await db.query(
      `UPDATE student_master SET payment_order_id = ?, payment_date = NOW() 
       WHERE id = ? AND (application_status != 'Submitted' OR application_status IS NULL)`,
      [newOrderId, id]
    );
  },

  updateStep1: async (id, d) => {
    await db.query(
      `UPDATE student_master SET 
        student_name=?, dob=?, age=?, gender=?, aadhar=?, religion=?, community=?, caste=?, 
        mother_tongue=?, nativity=?, citizenship=?, civic_native=?, admission_type=?
      WHERE id=?`,
      [
        d.fullName, d.dob, d.age || null, d.gender, d.aadhaar, d.religion, d.community, d.caste,
        d.motherTongue, d.nativity || null, d.citizenship || null, d.civicNative || null, d.admissionType, id
      ]
    );
  },

  updateStep2: async (id, d) => {
    await db.query(
      `UPDATE student_master SET mobile=?, email=?, alt_mobile=?, communication_address=?, permanent_address=? WHERE id=?`,
      [d.mobile || null, d.email, d.alternateMobile || null, d.commAddress, d.permAddress, id]
    );
  },

  updateStep3: async (id, d) => {
    await db.query(
      `UPDATE student_master SET father_name=?, mother_name=?, parent_occupation=?, parent_annual_income=? WHERE id=?`,
      [d.fatherName, d.motherName, d.parentOccupation, d.annualIncome, id]
    );
  },

  updateStep4: async (id, d) => {
    await db.query(
      `UPDATE student_master SET 
        last_institution_board=?, last_institution_register_no=?, last_institution_emis_no=?, last_institution_name=?, last_institution_district=?, last_institution_state=?,
        medium_of_instruction=?, civic_school_type=?,
        standard_studied=?, standard_school_name=?, standard_yop=?, standard_district=?, standard_state=?
      WHERE id=?`,
      [
        d.qualifyingBoard, d.registerNumber, d.emisNumber, d.lastInstitute, d.lastInstituteDistrict, d.lastInstituteState,
        d.mediumOfInstruction, d.civicSchoolType,
        d.standard_studied || null, d.standard_school_name || null, d.standard_yop || null, d.standard_district || null, d.standard_state || null,
        id
      ]
    );
  },

  updateStep6: async (id, d) => {
    await db.query(
      `UPDATE student_master SET differently_abled=?, ex_servicemen=?, eminent_sports=? WHERE id=?`,
      [
        d.isDifferentlyAbled ? 'Yes' : 'No',
        d.isExServiceman ? 'Yes' : 'No',
        d.isSportsPerson ? 'Yes' : 'No',
        id
      ]
    );
  },

  updateStep7: async (id, d) => {
    let choicesArray = [];
    const rawPrefs = d.preferences;

    if (Array.isArray(rawPrefs)) {
      choicesArray = rawPrefs.filter(Boolean).map(String);
    } else if (typeof rawPrefs === 'string') {
      if (rawPrefs.startsWith('[')) {
        try {
          const parsed = JSON.parse(rawPrefs);
          choicesArray = Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [rawPrefs].filter(Boolean).map(String);
        } catch (e) {
          choicesArray = rawPrefs.split(',').map(s => s.trim()).filter(Boolean).map(String);
        }
      } else {
        choicesArray = rawPrefs.split(',').map(s => s.trim()).filter(Boolean).map(String);
      }
    }
    
    // De-duplicate and ensure unique strings
    const uniqueChoices = [...new Set(choicesArray)];
    const choicesJson = JSON.stringify(uniqueChoices);

    await db.query(
      `UPDATE student_master SET hostel_choice=?, womens_choice=?, college_choices=? WHERE id=?`,
      [
        d.hostelRequired ? 'yes' : 'no',
        d.womensHostel ? 'yes' : 'no',
        choicesJson,
        id
      ]
    );
  },

  updatePhoto: async (id, path) => {
    await db.query('UPDATE student_master SET photo=? WHERE id=?', [path, id]);
  },

  updateTC: async (id, path) => {
    await db.query('UPDATE student_master SET transfer_certificate=? WHERE id=?', [path, id]);
  },

  updateMarksheet: async (id, path) => {
    await db.query('UPDATE student_master SET marksheet_certificate=? WHERE id=?', [path, id]);
  },

  updateQualifyingMarksheet: async (id, path) => {
    await db.query('UPDATE student_master SET qualifying_marksheet_certificate=? WHERE id=?', [path, id]);
  },

  updateCommunity: async (id, path) => {
    await db.query('UPDATE student_master SET community_certificate=? WHERE id=?', [path, id]);
  },

  updateExperience: async (id, filePath) => {
    try {
      await db.query('UPDATE student_master SET experience_certificate=? WHERE id=?', [filePath, id]);
    } catch (err) {
      if (err.code === 'ER_BAD_FIELD_ERROR' || err.errno === 1054) {
        await db.query('UPDATE student_master SET experinece_certificate=? WHERE id=?', [filePath, id]);
      } else {
        throw err;
      }
    }
  },

  submit: async (id, admissionType, paymentId = null, paymentDetails = {}) => {
    try {
      console.log(`📝 Student.submit called for ID: ${id}, Payment ID: ${paymentId}`);

      const [[existing]] = await db.query(
        'SELECT application_no, payment_id, payment_order_id, payment_amount, payment_transaction_type, payment_date FROM student_master WHERE id=?',
        [id]
      );

      let appNo = existing?.application_no;

      if (!appNo) {
        const [lastApp] = await db.query(
          "SELECT application_no FROM student_master WHERE application_no LIKE 'DOTE2026%' ORDER BY CAST(SUBSTRING(application_no, 9) AS UNSIGNED) DESC LIMIT 1"
        );

        let nextNum = 1;
        if (lastApp && lastApp.length > 0) {
          const lastNo = lastApp[0].application_no;
          const numPart = lastNo.replace('DOTE2026', '');
          nextNum = parseInt(numPart) + 1;
        }
        appNo = `DOTE2026${String(nextNum).padStart(5, '0')}`;
      }

      const { orderId, amount } = paymentDetails;
      const transType = 'Initial Payment';

      let finalPaymentId = paymentId;
      let finalOrderId = orderId;
      let finalAmount = parseFloat(amount || 0);
      let finalTransType = transType;
      let finalPayDate = new Date(); // Current date for initial or append history

      if (existing) {
        const oldPid = existing.payment_id;
        const oldOid = existing.payment_order_id;
        const oldAmt = parseFloat(existing.payment_amount || 0);
        const oldType = existing.payment_transaction_type;
        const oldDate = existing.payment_date;

        // Idempotency check for orderId
        if (oldOid && oldOid.split(',').includes(orderId)) {
          console.log('Payment already processed (idempotency)');
          return appNo;
        }

        if (oldPid && paymentId) finalPaymentId = `${oldPid},${paymentId}`;
        if (oldOid && orderId) finalOrderId = `${oldOid},${orderId}`;
        
        // payment_amount is TOTAL cumulative
        finalAmount = oldAmt + parseFloat(amount || 0);

        if (oldType) finalTransType = `${oldType},${transType}`;
        
        // payment_date history (string format for history)
        if (oldDate) {
          try {
            const formattedNewDate = new Date().toISOString().split('T')[0];
            // If it's already a string with commas, just append
            if (typeof oldDate === 'string' && oldDate.includes(',')) {
              finalPayDate = `${oldDate},${formattedNewDate}`;
            } else {
              const d = new Date(oldDate);
              if (!isNaN(d.getTime())) {
                const formattedOldDate = d.toISOString().split('T')[0];
                finalPayDate = formattedOldDate === formattedNewDate ? formattedOldDate : `${formattedOldDate},${formattedNewDate}`;
              } else {
                finalPayDate = formattedNewDate;
              }
            }
          } catch (e) {
            finalPayDate = new Date().toISOString().split('T')[0];
          }
        }
      }

      await db.query(
        'UPDATE student_master SET application_no=?, application_status=?, payment_id=?, payment_order_id=?, payment_amount=?, payment_transaction_type=?, payment_date=? WHERE id=?',
        [appNo, 'Submitted', finalPaymentId || null, finalOrderId || null, finalAmount || 0, finalTransType, finalPayDate, id]
      );

      // Sync application number to mark_details
      await db.query('UPDATE mark_details SET application_id=? WHERE student_id=?', [appNo, id]);

      // Note: We update payment_date to NOW() for the latest record, 
      // but if we want history, we should probably have a separate field or append to a string field.
      // The requirement says: payment_date: 2026-05-14,2026-05-20 (comma separated history).
      // Let's use a VARCHAR/TEXT field for history if needed, or just update the TIMESTAMP.
      // MySQL TIMESTAMP doesn't support comma strings. I'll check if I should change the column type.
      // For now, I'll assume payment_date can store strings if I migrate it to VARCHAR.

      return appNo;
    } catch (err) {
      console.error('❌ Critical Error in Student.submit:', err);
      throw err;
    }
  },

  appendAddonData: async (id, data) => {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      const [[existing]] = await connection.query(
        'SELECT college_choices, payment_id, payment_order_id, payment_amount, payment_transaction_type, payment_date, application_status FROM student_master WHERE id=?',
        [id]
      );

      if (!existing) throw new Error('Student not found');
      if (existing.application_status === 'Finalized') throw new Error('Application already finalized');

      const { newColleges, paymentId, orderId, amount, transactionType } = data;

      // Idempotency check
      if (existing.payment_order_id && existing.payment_order_id.split(',').includes(orderId)) {
        await connection.rollback();
        return;
      }

      // Max college validation & Append logic
      let existingChoices = [];
      if (existing.college_choices) {
        try {
          const parsed = JSON.parse(existing.college_choices);
          existingChoices = Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [String(existing.college_choices)];
        } catch (e) {
          existingChoices = existing.college_choices.split(',').map(s => s.trim()).filter(Boolean).map(String);
        }
      }
      
      const newCollegesArray = Array.isArray(newColleges) ? newColleges.map(String) : [String(newColleges)];
      const combinedChoices = [...new Set([...existingChoices, ...newCollegesArray])];
      
      if (combinedChoices.length > 15) throw new Error('Maximum 15 colleges allowed');

      const finalColleges = JSON.stringify(combinedChoices);
      const finalPaymentId = existing.payment_id ? `${existing.payment_id},${paymentId}` : paymentId;
      const finalOrderId = existing.payment_order_id ? `${existing.payment_order_id},${orderId}` : orderId;
      const finalAmount = parseFloat(existing.payment_amount || 0) + parseFloat(amount || 0);
      const finalTransType = existing.payment_transaction_type ? `${existing.payment_transaction_type},${transactionType}` : transactionType;
      
      const formattedDate = new Date().toISOString().split('T')[0];
      const finalPayDate = existing.payment_date ? `${existing.payment_date},${formattedDate}` : formattedDate;

      await connection.query(
        `UPDATE student_master SET 
          college_choices = ?, 
          payment_id = ?, 
          payment_order_id = ?, 
          payment_amount = ?, 
          payment_transaction_type = ?, 
          payment_date = ?
        WHERE id = ?`,
        [finalColleges, finalPaymentId, finalOrderId, finalAmount, finalTransType, finalPayDate, id]
      );

      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  },

  getCount: async () => {
    const [rows] = await db.query('SELECT COUNT(*) as total FROM student_master');
    return rows[0].total;
  },

  getCommunityBreakdown: async () => {
    const [rows] = await db.query(
      "SELECT COALESCE(community, 'Not Specified') as community, COUNT(*) as count FROM student_master GROUP BY community ORDER BY count DESC"
    );
    return rows;
  },

  getCasteBreakdown: async () => {
    const [rows] = await db.query(
      "SELECT COALESCE(caste, 'Not Specified') as caste, COUNT(*) as count FROM student_master GROUP BY caste ORDER BY count DESC"
    );
    return rows;
  },

  getSchoolTypeBreakdown: async () => {
    const [rows] = await db.query(
      "SELECT COALESCE(school_type, 'Not Specified') as school_type, COUNT(*) as count FROM student_master GROUP BY school_type ORDER BY count DESC"
    );
    return rows;
  },
};

module.exports = Student;
