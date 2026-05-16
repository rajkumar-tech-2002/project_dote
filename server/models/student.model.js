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
    // Safer lookup for comma-separated values
    const [rows] = await db.query(
      'SELECT * FROM student_master WHERE FIND_IN_SET(?, REPLACE(payment_order_id, " ", ""))', 
      [orderId]
    );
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

    const formattedDate = new Date().toISOString().split('T')[0];

    await db.query(
      `UPDATE student_master SET payment_order_id = ?, payment_date = ? 
       WHERE id = ? AND (application_status != 'Submitted' OR application_status IS NULL)`,
      [newOrderId, formattedDate, id]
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
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      console.log(`🚀 [TRANSACTION START] Student.submit for ID: ${id}`);

      const [[existing]] = await connection.query(
        'SELECT application_no, payment_id, payment_order_id, payment_amount, payment_transaction_type, payment_date, application_status FROM student_master WHERE id=?',
        [id]
      );

      // ── Diagnostic: log DB state at entry so failures are visible in logs
      console.log(`🔎 [submit] Current DB state for student ${id}:`, {
        application_status:       existing ? existing.application_status : 'NOT FOUND',
        application_no:           existing ? existing.application_no : null,
        payment_id:               existing ? existing.payment_id : null,
        payment_order_id:         existing ? existing.payment_order_id : null,
        payment_amount:           existing ? existing.payment_amount : null,
        payment_transaction_type: existing ? existing.payment_transaction_type : null,
      });

      if (!existing) {
        throw new Error(`Student record not found for ID: ${id}`);
      }

      const currentYear = new Date().getFullYear();
      const yearPrefix = `DOTE${currentYear}`;

      let appNo = existing.application_no;
      if (!appNo) {
        console.log(`📝 Generating new application number for ${currentYear}...`);
        // Filter by current year prefix to ensure safe incrementing within the year
        const [rows] = await connection.query(
          "SELECT application_no FROM student_master WHERE application_no LIKE ? ORDER BY CAST(SUBSTRING(application_no, 9) AS UNSIGNED) DESC LIMIT 1",
          [`${yearPrefix}%`]
        );

        let nextNum = 1;
        if (rows && rows.length > 0) {
          const lastNo = rows[0].application_no;
          const numPart = lastNo.replace(yearPrefix, '');
          nextNum = parseInt(numPart) + 1;
        }
        appNo = `${yearPrefix}${String(nextNum).padStart(5, '0')}`;
        console.log(`✅ Generated AppNo: ${appNo}`);
      } else {
        console.log(`ℹ️ Using existing AppNo: ${appNo}`);
      }

      const { orderId, amount } = paymentDetails;
      const transType = 'Initial Payment';
      const formattedDate = new Date().toISOString().split('T')[0];

      // History tracking
      let finalPaymentId = paymentId;
      let finalOrderId = orderId;
      let finalAmount = parseFloat(amount || 0);
      let finalTransType = transType;
      let finalPayDate = formattedDate;

      const oldOid = existing.payment_order_id;
      if (oldOid) {
        const oids = String(oldOid).split(',').map(s => s.trim()).filter(Boolean);
        if (orderId && oids.includes(String(orderId))) {
          // The ONLY reliable completion gate is application_status = 'Submitted'.
          // Checking payment_id / payment_amount / payment_transaction_type causes false
          // positives when a prior abandoned attempt left those fields partially filled.
          if (existing.application_status === 'Submitted') {
            console.log(`⚠️ Order ${orderId} — application already Submitted. Skipping update.`);
            await connection.commit();
            return appNo;
          }
          // Order was initiated earlier but not yet submitted — continue with the update.
          // Keep existing order history, do not append duplicate order id.
          console.log(`ℹ️ Order ${orderId} found in payment_order_id but not yet Submitted. Proceeding with update.`);
          finalOrderId = oldOid;
        } else if (orderId) {
          finalOrderId = oldOid ? `${oldOid},${orderId}` : orderId;
        }
      } else if (orderId) {
        finalOrderId = orderId;
      }

      const oldPid = existing.payment_id;
      const oldAmt = parseFloat(existing.payment_amount || 0);
      const oldType = existing.payment_transaction_type;
      const oldDate = existing.payment_date;

      if (oldPid && paymentId) finalPaymentId = `${oldPid},${paymentId}`;
      finalAmount = oldAmt + parseFloat(amount || 0);
      if (oldType) finalTransType = `${oldType},${transType}`;
      if (oldDate) finalPayDate = `${oldDate},${formattedDate}`;

      // ── Diagnostic: log exactly what will be written
      console.log(`💾 [submit] Writing to student_master:`, {
        id,
        appNo,
        application_status:       'Submitted',
        payment_id:               finalPaymentId || null,
        payment_order_id:         finalOrderId   || null,
        payment_amount:           finalAmount    || 0,
        payment_transaction_type: finalTransType,
        payment_date:             finalPayDate,
      });

      const [updateResult] = await connection.query(
        'UPDATE student_master SET application_no=?, application_status=?, payment_id=?, payment_order_id=?, payment_amount=?, payment_transaction_type=?, payment_date=? WHERE id=?',
        [appNo, 'Submitted', finalPaymentId || null, finalOrderId || null, finalAmount || 0, finalTransType, finalPayDate, id]
      );

      // ── Critical check: if affectedRows = 0, the UPDATE silently did nothing
      if (!updateResult || updateResult.affectedRows === 0) {
        throw new Error(
          `❌ student_master UPDATE affected 0 rows for student ${id}. ` +
          `Possible cause: WHERE id=${id} matched no record, or a DB lock.`
        );
      }
      console.log(`✅ [submit] student_master updated. affectedRows=${updateResult.affectedRows}, changedRows=${updateResult.changedRows}`);

      console.log('💾 Syncing mark_details...');
      try {
        await connection.query('UPDATE mark_details SET application_id=? WHERE student_id=?', [appNo, id]);
      } catch (markErr) {
        console.warn('⚠️ Could not sync mark_details:', markErr.message);
      }

      await connection.commit();
      console.log('🏁 [TRANSACTION COMMIT] Student.submit successful');

      // ── Post-commit verification: re-read from DB to confirm data landed
      const [[saved]] = await db.query(
        'SELECT application_no, application_status, payment_id, payment_amount, payment_transaction_type FROM student_master WHERE id=?',
        [id]
      );
      if (!saved || saved.application_status !== 'Submitted') {
        console.error(`❌ [submit] POST-COMMIT VERIFICATION FAILED for student ${id}!`, saved);
        // Don't throw here — commit already happened — but log prominently
      } else {
        console.log(`✅ [submit] POST-COMMIT VERIFIED:`, {
          application_no:     saved.application_no,
          application_status: saved.application_status,
          payment_id:         saved.payment_id,
          payment_amount:     saved.payment_amount,
        });
      }

      return appNo;
    } catch (err) {
      if (connection) await connection.rollback();
      console.error('❌ [TRANSACTION ROLLBACK] Student.submit error:', err);
      throw err;
    } finally {
      if (connection) connection.release();
    }
  },

  appendAddonData: async (id, data) => {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      console.log(`🚀 [TRANSACTION START] Student.appendAddonData for ID: ${id}`);

      const [[existing]] = await connection.query(
        'SELECT college_choices, payment_id, payment_order_id, payment_amount, payment_transaction_type, payment_date, application_status FROM student_master WHERE id=?',
        [id]
      );

      if (!existing) throw new Error('Student not found');
      if (existing.application_status === 'Finalized') throw new Error('Application already finalized');

      const { newColleges, paymentId, orderId, amount, transactionType } = data;

      // Idempotency check
      if (existing.payment_order_id) {
        const oids = String(existing.payment_order_id).split(',').map(s => s.trim());
        if (orderId && oids.includes(String(orderId))) {
          console.log(`⚠️ Addon Order ${orderId} already processed (Idempotency). Skipping.`);
          await connection.commit();
          return;
        }
      }

      // Max college validation & Append logic
      let existingChoices = [];
      if (existing.college_choices) {
        try {
          const parsed = JSON.parse(existing.college_choices);
          existingChoices = Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [String(existing.college_choices)];
        } catch (e) {
          existingChoices = String(existing.college_choices).split(',').map(s => s.trim()).filter(Boolean).map(String);
        }
      }
      
      const newCollegesArray = Array.isArray(newColleges) ? newColleges.map(String) : [String(newColleges)];
      const combinedChoices = [...new Set([...existingChoices, ...newCollegesArray])];
      
      if (combinedChoices.length > 15) throw new Error('Maximum 15 colleges allowed');

      const finalColleges = JSON.stringify(combinedChoices);
      const formattedDate = new Date().toISOString().split('T')[0];

      let finalPaymentId = paymentId;
      let finalOrderId = orderId;
      let finalAmount = parseFloat(existing.payment_amount || 0) + parseFloat(amount || 0);
      let finalTransType = transactionType;
      let finalPayDate = formattedDate;

      if (existing.payment_id && paymentId) finalPaymentId = `${existing.payment_id},${paymentId}`;
      if (existing.payment_order_id && orderId) finalOrderId = `${existing.payment_order_id},${orderId}`;
      if (existing.payment_transaction_type) finalTransType = `${existing.payment_transaction_type},${transactionType}`;
      if (existing.payment_date) finalPayDate = `${existing.payment_date},${formattedDate}`;

      console.log('💾 Updating student_master (Addon)...');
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
      console.log('🏁 [TRANSACTION COMMIT] Student.appendAddonData successful');
    } catch (err) {
      if (connection) await connection.rollback();
      console.error('❌ [TRANSACTION ROLLBACK] Student.appendAddonData error:', err);
      throw err;
    } finally {
      if (connection) connection.release();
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
