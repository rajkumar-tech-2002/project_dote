const db = require('../config/db.config');

const Student = {
  findByEmail: async (email) => {
    const [rows] = await db.query('SELECT * FROM student_master WHERE email = ?', [email]);
    return rows[0];
  },

  // Add more queries for student application here

  findById: async (id) => {
    const [rows] = await db.query('SELECT * FROM student_master WHERE id = ?', [id]);
    return rows[0];
  },

  findByAadhaar: async (aadhar) => {
    const [rows] = await db.query('SELECT id FROM student_master WHERE aadhar = ?', [aadhar]);
    return rows[0];
  },

  findByOrderId: async (orderId) => {
    const [rows] = await db.query('SELECT * FROM student_master WHERE payment_order_id = ?', [orderId]);
    return rows[0];
  },

  updatePaymentInitiation: async (id, orderId) => {
    // Only update order ID if they haven't already successfully submitted
    await db.query(
      `UPDATE student_master SET payment_order_id = ?, payment_date = NOW() 
       WHERE id = ? AND (application_status != 'Submitted' OR application_status IS NULL)`,
      [orderId, id]
    );
  },

  updateStep1: async (id, d) => {
    await db.query(
      `UPDATE student_master SET 
        student_name=?, dob=?, age=?, gender=?, aadhar=?, religion=?, community=?, caste=?, 
        admission_type=?, mother_tongue=?, nativity=?, citizenship=?, civic_native=? 
      WHERE id=?`,
      [
        d.fullName, d.dob, d.age || null, d.gender, d.aadhaar, d.religion, d.community, d.caste,
        d.admissionType, d.motherTongue, d.nativity || null, d.citizenship || null, d.civicNative || null, id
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
    await db.query(
      `UPDATE student_master SET hostel_choice=?, womens_choice=?, college_choices=? WHERE id=?`,
      [
        d.hostelRequired ? 'yes' : 'no',
        d.womensHostel ? 'yes' : 'no',
        JSON.stringify(d.preferences || []),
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

  submit: async (id, paymentId = null, paymentDetails = {}) => {
    try {
      console.log(`📝 Student.submit called for ID: ${id}, Payment ID: ${paymentId}`);
      // Sequential Application Number Generation: DOTE202600001, DOTE202600002, etc.
      const [lastApp] = await db.query(
        "SELECT application_no FROM student_master WHERE application_no LIKE 'DOTE2026%' ORDER BY CAST(SUBSTRING(application_no, 9) AS UNSIGNED) DESC LIMIT 1"
      );
      
      let nextNum = 1;
      if (lastApp && lastApp.length > 0) {
        const lastNo = lastApp[0].application_no;
        const numPart = lastNo.replace('DOTE2026', '');
        nextNum = parseInt(numPart) + 1;
      }
      
      const appNo = `DOTE2026${String(nextNum).padStart(5, '0')}`;
      const { orderId, amount } = paymentDetails;

      if (paymentId) {
        try {
          console.log(`🔄 Attempting to update payment details for ID: ${id}...`);
          const [result] = await db.query(
            'UPDATE student_master SET application_no=?, application_status=?, payment_id=?, payment_order_id=?, payment_amount=?, payment_date=NOW() WHERE id=?',
            [appNo, 'Submitted', paymentId, orderId || null, amount || null, id]
          );
          console.log(`✅ Update result: ${result.affectedRows} rows affected`);
          
          if (result.affectedRows === 0) {
            console.warn(`⚠️ No record found for Student ID: ${id}. Update failed.`);
          }
        } catch (e) {
          console.error(`❌ SQL Error during payment update: ${e.message}`);
          // Fallback: If new columns don't exist yet, just store the basic payment_id
          if (e.code === 'ER_BAD_FIELD_ERROR' || e.errno === 1054) {
            console.log("🔄 Retrying with legacy columns...");
            const [result] = await db.query(
              'UPDATE student_master SET application_no=?, application_status=?, payment_id=? WHERE id=?',
              [appNo, 'Submitted', paymentId, id]
            );
            console.log(`✅ Legacy update result: ${result.affectedRows} rows affected`);
          } else {
            throw e;
          }
        }
      } else {
        console.log(`🔄 Updating record without payment for ID: ${id}...`);
        await db.query('UPDATE student_master SET application_no=?, application_status=? WHERE id=?', [
          appNo,
          'Submitted',
          id,
        ]);
      }
      return appNo;
    } catch (err) {
      console.error('❌ Critical Error in Student.submit:', err);
      throw err;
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
