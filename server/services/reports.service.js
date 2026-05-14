const db = require('../config/db.config');
const XLSX = require('xlsx');

// Updated to strictly match your student_master table
const APP_STATUS_COL = 'application_status';

exports.TYPE_LABELS = {
  date: 'Date',
  gender: 'Gender',
  community: 'Community',
  admission_type: 'Admission Type',
  college: 'Selected College',
  district: 'District',
  hostel: 'Hostel requirement',
};

exports.REPORT_TYPES_ADMIN = ['date', 'gender', 'community', 'admission_type', 'college', 'district', 'hostel'];
exports.REPORT_TYPES_COLLEGE = ['date', 'gender', 'community', 'admission_type', 'district', 'hostel'];

/** Helper to format date label for charts */
function formatDateLabel(d) {
  if (!d || d === '—') return '—';
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return String(d);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

/** Helper to normalize hostel values */
function normalizeHostelLabel(raw) {
  if (raw == null || String(raw).trim() === '') return 'Not specified';
  const v = String(raw).trim().toLowerCase();
  if (v === 'yes' || v === 'y' || v === '1') return 'Yes';
  if (v === 'no' || v === 'n' || v === '0') return 'No';
  return String(raw).trim();
}

/** Helper to limit results to Top N and group others */
function limitToTopN(data, n) {
  if (data.length <= n) return data;
  const top = data.slice(0, n);
  const othersCount = data.slice(n).reduce((sum, item) => sum + item.count, 0);
  return [...top, { label: 'Others', count: othersCount }];
}

/** 1. Filter Parser */
exports.parseFilters = (query) => {
  const dateFrom = query.dateFrom || null;
  const dateTo = query.dateTo || null;
  const submittedOnly = query.submittedOnly === 'true' || query.submittedOnly === '1';
  const paidOnly = query.paidOnly === 'true' || query.paidOnly === '1';
  const rawPaymentStatus = String(query.paymentStatus || '').toLowerCase();
  const paymentStatus = ['all', 'paid', 'pending'].includes(rawPaymentStatus)
    ? rawPaymentStatus
    : (paidOnly ? 'paid' : 'all');
  const rawAppStatus = String(query.appStatus || '').toLowerCase();
  // If submittedOnly checkbox is true, we force appStatus to 'submitted' unless explicitly set to something else
  const appStatus = (submittedOnly && rawAppStatus !== 'draft') 
    ? 'submitted' 
    : (['all', 'submitted', 'draft'].includes(rawAppStatus) ? rawAppStatus : 'all');
  
  const appType = query.appType || query.admissionType || null;
  const college = query.college || query.insCode || null;

  return { 
    dateFrom, 
    dateTo, 
    submittedOnly: appStatus === 'submitted', 
    appStatus, 
    paidOnly: paymentStatus === 'paid', 
    paymentStatus,
    appType,
    college
  };
};

function buildDateCondition(field, from, to, params) {
  if (from && to) {
    params.push(from, to);
    return `DATE(${field}) BETWEEN ? AND ?`;
  } else if (from) {
    params.push(from);
    return `DATE(${field}) >= ?`;
  } else if (to) {
    params.push(to);
    return `DATE(${field}) <= ?`;
  }
  return null;
}

function applyApplicationStatusFilter(whereParts, appStatus) {
  if (appStatus === 'submitted') {
    whereParts.push("(LOWER(COALESCE(application_status, '')) = 'submitted' OR (application_no IS NOT NULL AND TRIM(application_no) <> ''))");
  } else if (appStatus === 'draft') {
    whereParts.push("(LOWER(COALESCE(application_status, '')) = 'draft' OR application_no IS NULL OR TRIM(application_no) = '')");
  }
}

function applyPaymentStatusFilter(whereParts, paymentStatus, paidOnlyFallback = false) {
  const normalized = ['all', 'paid', 'pending'].includes(String(paymentStatus || '').toLowerCase())
    ? String(paymentStatus || '').toLowerCase()
    : (paidOnlyFallback ? 'paid' : 'all');

  if (normalized === 'paid') {
    whereParts.push("(payment_order_id IS NOT NULL AND TRIM(payment_order_id) <> '' AND payment_amount IS NOT NULL)");
  } else if (normalized === 'pending') {
    whereParts.push("(payment_order_id IS NULL OR TRIM(payment_order_id) = '' OR payment_amount IS NULL)");
  }

  return normalized;
}

/** 2. Legacy Report Logic (Maintained for individual tab support) */
exports.fetchReportData = async (type, filters, insCodeFilter = null) => {
  let whereParts = ['1=1'];
  let params = [];

  applyApplicationStatusFilter(whereParts, filters.appStatus || (filters.submittedOnly ? 'submitted' : 'all'));
  if (filters.dateFrom) {
    whereParts.push('DATE(created_at) >= ?');
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    whereParts.push('DATE(created_at) <= ?');
    params.push(filters.dateTo);
  }
  applyPaymentStatusFilter(whereParts, filters.paymentStatus, filters.paidOnly);
  if (insCodeFilter) {
    whereParts.push('college_choices LIKE ?');
    params.push(`%"${insCodeFilter}"%`);
  }

  const where = whereParts.join(' AND ');

  if (type === 'college') {
    const [students] = await db.query(`SELECT college_choices FROM student_master WHERE ${where}`, params);
    const codeMap = new Map();
    for (const row of students) {
      if (!row.college_choices) continue;
      try {
        const arr = JSON.parse(row.college_choices);
        if (!Array.isArray(arr)) continue;
        const seen = new Set();
        for (const code of arr) {
          const c = String(code).trim();
          if (!c || seen.has(c)) continue;
          seen.add(c);
          codeMap.set(c, (codeMap.get(c) || 0) + 1);
        }
      } catch (e) {}
    }
    const codes = [...codeMap.keys()];
    if (codes.length === 0) return { rows: [], note: null };
    const [insts] = await db.query('SELECT ins_code, ins_name, ins_district FROM institution_master WHERE ins_code IN (?)', [codes]);
    const meta = new Map(insts.map(i => [i.ins_code, { name: i.ins_name, district: i.ins_district }]));
    const rows = [...codeMap.entries()]
      .map(([code, count]) => ({ 
        label: meta.has(code) ? `(${code}) ${meta.get(code).name}, ${meta.get(code).district}` : code, 
        count 
      }))
      .sort((a, b) => b.count - a.count);
    return { rows, note: 'Ranking by student count.' };
  }

  if (type === 'date') {
    const [dbRows] = await db.query(
      `SELECT DATE(created_at) AS regDate, application_no, student_name, mobile FROM student_master WHERE ${where} ORDER BY created_at ASC`,
      params
    );
    const rows = dbRows.map(r => ({
      label: formatDateLabel(r.regDate),
      count: 1,
      applicationNo: r.application_no || '—',
      studentName: r.student_name || '—',
      contact: r.mobile || '—'
    }));
    return { rows, note: null };
  }

  // Standard grouped reports (Gender, Community, etc.)
  let groupExpr;
  switch (type) {
    case 'gender': groupExpr = "COALESCE(NULLIF(TRIM(gender), ''), 'Not specified')"; break;
    case 'community': groupExpr = "COALESCE(NULLIF(TRIM(community), ''), 'Not specified')"; break;
    case 'admission_type': groupExpr = "COALESCE(NULLIF(TRIM(admission_type), ''), 'Not specified')"; break;
    case 'district': groupExpr = "COALESCE(NULLIF(TRIM(civic_native), ''), 'Not specified')"; break;
    case 'hostel': groupExpr = 'hostel_choice'; break;
    default: groupExpr = "COALESCE(NULLIF(TRIM(gender), ''), 'Not specified')";
  }

  const [rows] = await db.query(
    `SELECT ${groupExpr} AS label, COUNT(*) AS count FROM student_master WHERE ${where} GROUP BY label ORDER BY label ASC`,
    params
  );
  const out = rows.map(r => ({
    label: type === 'hostel' ? normalizeHostelLabel(r.label) : (type.includes('date') ? formatDateLabel(r.label) : r.label),
    count: Number(r.count)
  }));
  return { rows: out, note: null };
};

/** 3. Unified Dashboard API (Aggregation + Pagination) */
exports.fetchUnifiedReportData = async (params, insCodeFilter = null) => {
  const { 
    dateFrom, 
    dateTo, 
    submittedOnly, 
    appStatus: rawAppStatus, 
    paidOnly, 
    paymentStatus: rawPaymentStatus, 
    gender, 
    college, 
    district, 
    hostel, 
    appType, 
    search, 
    page = 1, 
    limit = 10,
    type = 'overall' // overall, college, admission, gender
  } = params;

  let whereParts = ['1=1'];
  let sqlParams = [];

  const appStatus = ['all', 'submitted', 'draft'].includes(String(rawAppStatus || '').toLowerCase())
    ? String(rawAppStatus || '').toLowerCase()
    : (submittedOnly === 'true' || submittedOnly === '1' ? 'submitted' : 'all');

  applyApplicationStatusFilter(whereParts, appStatus);
  applyPaymentStatusFilter(whereParts, rawPaymentStatus, paidOnly === 'true' || paidOnly === '1');
  if (dateFrom) { whereParts.push('DATE(created_at) >= ?'); sqlParams.push(dateFrom); }
  if (dateTo) { whereParts.push('DATE(created_at) <= ?'); sqlParams.push(dateTo); }
  
  // Tab-specific basic filters/logic
  if (type === 'college') {
    whereParts.push("college_choices IS NOT NULL AND college_choices <> '' AND college_choices <> '[]'");
  } else if (type === 'admission') {
    whereParts.push("admission_type IS NOT NULL AND admission_type <> ''");
  } else if (type === 'gender') {
    whereParts.push("gender IS NOT NULL AND gender <> ''");
  }

  if (gender) { whereParts.push('gender = ?'); sqlParams.push(gender); }
  if (district) {
    const districts = district.split(',').map(d => d.trim()).filter(Boolean);
    if (districts.length > 0) {
      whereParts.push(`civic_native IN (${districts.map(() => '?').join(',')})`);
      sqlParams.push(...districts);
    }
  }
  if (hostel) { whereParts.push('hostel_choice = ?'); sqlParams.push(hostel === 'Yes' ? 'yes' : 'no'); }
  if (appType) {
    if (appType === 'First Year') {
      whereParts.push("admission_type LIKE 'First Year%'");
    } else {
      whereParts.push('admission_type = ?');
      sqlParams.push(appType);
    }
  }
  
  const targetCode = college || insCodeFilter;
  if (targetCode) {
    const codes = targetCode.split(',').map(c => c.trim()).filter(Boolean);
    if (codes.length > 0) {
      const orParts = codes.map(() => 'college_choices LIKE ?');
      whereParts.push(`(${orParts.join(' OR ')})`);
      sqlParams.push(...codes.map(c => `%"${c}"%`));
    }
  }

  if (search) {
    whereParts.push('(student_name LIKE ? OR application_no LIKE ? OR mobile LIKE ? OR admission_type LIKE ? OR gender LIKE ? OR civic_native LIKE ? OR college_choices LIKE ? OR application_status LIKE ?)');
    sqlParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = whereParts.join(' AND ');
  
  // Dynamic Sorting based on type
  let orderBy = 'created_at DESC';
  if (type === 'college') orderBy = 'college_choices ASC, created_at DESC';
  else if (type === 'admission') orderBy = 'admission_type ASC, created_at DESC';
  else if (type === 'gender') orderBy = 'gender ASC, created_at DESC';

  // Table Data (Paginated)
  const offset = (Number(page) - 1) * Number(limit);
  const [rows] = await db.query(
    `SELECT id, application_no, admission_type, student_name, gender, college_choices, civic_native, hostel_choice, application_status, mobile, created_at, payment_amount, payment_order_id, payment_id
     FROM student_master WHERE ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...sqlParams, Number(limit), offset]
  );

  const [countRes] = await db.query(`SELECT COUNT(*) as total FROM student_master WHERE ${whereClause}`, sqlParams);
  const total = countRes[0].total;

  const processedRows = rows.map(r => {
    let collegeChoicesStr = '—';
    try {
      const choices = JSON.parse(r.college_choices);
      if (Array.isArray(choices) && choices.length > 0) {
        collegeChoicesStr = choices.join(', ');
      }
    } catch (e) {}
    return {
      id: r.id,
      applicationNo: r.application_no || '—',
      appType: r.admission_type || '—',
      studentName: r.student_name || '—',
      gender: r.gender || '—',
      district: r.civic_native || '—',
      hostel: normalizeHostelLabel(r.hostel_choice),
      status: r.application_status || '—',
      mobile: r.mobile || '—',
      paidAmount: r.payment_amount ? `Rs. ${r.payment_amount}` : '—',
      orderId: r.payment_order_id || '—',
      paymentId: r.payment_id || '—',
      paymentDetails: r.payment_id ? `Paid (Rs. ${r.payment_amount || 0})` : 'Unpaid',
      createdAt: formatDateLabel(r.created_at),
      collegeSelected: collegeChoicesStr
    };
  });

  // Aggregated Data for Charts
  const [genderData] = await db.query(`SELECT gender as label, COUNT(*) as count FROM student_master WHERE ${whereClause} GROUP BY label`, sqlParams);
  const [districtRaw] = await db.query(`SELECT civic_native as label, COUNT(*) as count FROM student_master WHERE ${whereClause} GROUP BY label ORDER BY count DESC`, sqlParams);
  const [hostelRaw] = await db.query(`SELECT hostel_choice as label, COUNT(*) as count FROM student_master WHERE ${whereClause} GROUP BY label`, sqlParams);
  
  const hostelMap = new Map();
  hostelRaw.forEach(r => { const l = normalizeHostelLabel(r.label); hostelMap.set(l, (hostelMap.get(l) || 0) + r.count); });
  
  const [trendData] = await db.query(`SELECT DATE_FORMAT(created_at, '%b %Y') as label, COUNT(*) as count FROM student_master WHERE ${whereClause} GROUP BY label ORDER BY MIN(created_at) ASC`, sqlParams);

  return {
    tableData: { rows: processedRows, total, page: Number(page), limit: Number(limit) },
    charts: {
      gender: genderData.map(r => ({ label: r.label || 'Not specified', count: r.count })),
      hostel: [...hostelMap.entries()].map(([label, count]) => ({ label, count })),
      district: limitToTopN(districtRaw.map(r => ({ label: r.label || 'Not specified', count: r.count })), 10),
      // College Aggregation (First choice distribution)
      college: await (async () => {
        const [students] = await db.query(`SELECT college_choices FROM student_master WHERE ${whereClause}`, sqlParams);
        const codeMap = new Map();
        for (const s of students) {
          if (!s.college_choices) continue;
          try {
            const choices = JSON.parse(s.college_choices);
            if (Array.isArray(choices) && choices.length > 0) {
              const first = String(choices[0]).trim();
              if (first) codeMap.set(first, (codeMap.get(first) || 0) + 1);
            }
          } catch (e) {}
        }
        const codes = [...codeMap.keys()];
        if (codes.length === 0) return [];
        const [insts] = await db.query('SELECT ins_code, ins_name, ins_district FROM institution_master WHERE ins_code IN (?)', [codes]);
        const metaMap = new Map(insts.map(i => [i.ins_code, { name: i.ins_name, district: i.ins_district }]));
        const collegeList = [...codeMap.entries()]
          .map(([code, count]) => ({ 
            label: metaMap.has(code) ? `(${code}) ${metaMap.get(code).name}, ${metaMap.get(code).district}` : code, 
            count 
          }))
          .sort((a, b) => b.count - a.count);
        return limitToTopN(collegeList, 10);
      })(),
      monthlyTrend: trendData
    }
  };
};

/** 4. XLSX Export Buffer */
exports.buildReportXlsxBuffer = (rows, type, filters, note, fileSlug, scopeLabel = null) => {
  const typeLabel = exports.TYPE_LABELS[type] || type;
  let sheetRows;
  if (type === 'date') {
    sheetRows = rows.map((r, idx) => ({
      'Sl.No': idx + 1,
      Date: r.label,
      'Application Number': r.applicationNo,
      'Student Name': r.studentName,
      'Contact Number': r.contact
    }));
  } else {
    sheetRows = rows.map(r => ({ [typeLabel]: r.label, Count: r.count }));
  }
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Report');

  const meta = [
    { Field: 'Report type', Value: typeLabel },
    { Field: 'Generated at', Value: new Date().toISOString() },
    { Field: 'Application type', Value: (() => {
      const status = String(filters.appStatus || (filters.submittedOnly ? 'submitted' : 'all')).toLowerCase();
      if (status === 'submitted') return 'Submitted';
      if (status === 'draft') return 'Draft';
      return 'All';
    })() },
    { Field: 'Payment status', Value: (() => {
      const status = String(filters.paymentStatus || (filters.paidOnly ? 'paid' : 'all')).toLowerCase();
      if (status === 'paid') return 'Paid';
      if (status === 'pending') return 'Pending';
      return 'All';
    })() },
  ];
  if (filters.dateFrom) meta.push({ Field: 'Date from', Value: filters.dateFrom });
  if (filters.dateTo) meta.push({ Field: 'Date to', Value: filters.dateTo });
  if (scopeLabel) meta.push({ Field: 'Scope', Value: scopeLabel });
  if (note) meta.push({ Field: 'Note', Value: note });
  const wsMeta = XLSX.utils.json_to_sheet(meta);
  XLSX.utils.book_append_sheet(wb, wsMeta, 'Filters');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return { buffer: buf, filename: `${fileSlug}-${type}-${new Date().toISOString().slice(0, 10)}.xlsx` };
};

/** 5. Consolidated Polytechnic Report */
exports.fetchConsolidatedPolytechnicReport = async (filters) => {
  const { dateFrom, dateTo, submittedOnly, appType, college } = filters;
  let whereParts = ['created_at IS NOT NULL'];
  let params = [];

  // Registration count: always filter by application_status = 'submitted' when submittedOnly is checked
  if (submittedOnly) {
    whereParts.push("LOWER(application_status) = 'submitted'");
  }

  if (appType) {
    if (appType === 'First Year') {
      whereParts.push("admission_type LIKE 'First Year%'");
    } else {
      whereParts.push("admission_type = ?");
      params.push(appType);
    }
  }

  if (college) {
    whereParts.push("college_choices LIKE ?");
    params.push(`%"${college}"%`);
  }

  // Date filter on created_at for registration grouping
  const dateCond = buildDateCondition('created_at', dateFrom, dateTo, params);
  if (dateCond) whereParts.push(dateCond);

  // Build payment date conditions for the CASE expression
  let payDateParts = [];
  if (dateFrom && dateTo) {
    payDateParts.push(`DATE(payment_date) BETWEEN '${dateFrom}' AND '${dateTo}'`);
  } else if (dateFrom) {
    payDateParts.push(`DATE(payment_date) >= '${dateFrom}'`);
  } else if (dateTo) {
    payDateParts.push(`DATE(payment_date) <= '${dateTo}'`);
  }

  const payDateCond = payDateParts.length > 0 ? ` AND ${payDateParts.join(' AND ')}` : '';

  const whereClause = whereParts.join(' AND ');

  const query = `
    SELECT 
      CASE WHEN admission_type LIKE 'First Year%' THEN 'First Year' ELSE admission_type END as admission_type, 
      DATE(created_at) as report_date, 
      COUNT(*) as total_registration,
      SUM(
        CASE WHEN 
          LOWER(application_status) = 'submitted'
          AND payment_date IS NOT NULL
          AND payment_order_id IS NOT NULL AND TRIM(payment_order_id) <> ''
          AND payment_amount IS NOT NULL AND payment_amount > 0
          ${payDateCond}
        THEN 1 ELSE 0 END
      ) as payment_done
    FROM student_master
    WHERE ${whereClause}
    GROUP BY 
      CASE WHEN admission_type LIKE 'First Year%' THEN 'First Year' ELSE admission_type END, 
      DATE(created_at)
    ORDER BY DATE(created_at) ASC, admission_type ASC
  `;

  console.log('[Polytechnic Report] SQL:', query);
  console.log('[Polytechnic Report] Params:', params);

  const [rows] = await db.query(query, params);

  return rows.map(r => ({
    admissionType: r.admission_type || '—',
    date: formatDateLabel(r.report_date),
    totalRegistrationCount: Number(r.total_registration),
    paymentDoneCount: Number(r.payment_done)
  }));
};

/** 6. Consolidated Registration College Wise */
exports.fetchConsolidatedCollegeWiseReport = async (filters) => {
  const { dateFrom, dateTo, submittedOnly, appType, college } = filters;
  let whereParts = ['sm.created_at IS NOT NULL'];
  let params = [];

  if (submittedOnly) {
    whereParts.push("LOWER(sm.application_status) = 'submitted'");
  }

  if (appType) {
    if (appType === 'First Year') {
      whereParts.push("sm.admission_type LIKE 'First Year%'");
    } else {
      whereParts.push("sm.admission_type = ?");
      params.push(appType);
    }
  }

  let imWhere = '1=1';
  let imParams = [];
  if (college) {
    imWhere = "im.ins_code = ?";
    imParams.push(college);
  }

  // Date filter on created_at for registration grouping
  const dateCond = buildDateCondition('sm.created_at', dateFrom, dateTo, params);
  if (dateCond) whereParts.push(dateCond);

  // Build payment date conditions for the CASE expression
  let payDateParts = [];
  if (dateFrom && dateTo) {
    payDateParts.push(`DATE(sm.payment_date) BETWEEN '${dateFrom}' AND '${dateTo}'`);
  } else if (dateFrom) {
    payDateParts.push(`DATE(sm.payment_date) >= '${dateFrom}'`);
  } else if (dateTo) {
    payDateParts.push(`DATE(sm.payment_date) <= '${dateTo}'`);
  }

  const payDateCond = payDateParts.length > 0 ? ` AND ${payDateParts.join(' AND ')}` : '';

  const whereClause = whereParts.join(' AND ');

  // Payment CASE: strict validation of submitted + payment fields
  const payCase = `
    LOWER(sm.application_status) = 'submitted'
    AND sm.payment_date IS NOT NULL
    AND sm.payment_order_id IS NOT NULL AND TRIM(sm.payment_order_id) <> ''
    AND sm.payment_amount IS NOT NULL AND sm.payment_amount > 0
    ${payDateCond}
  `;

  const query = `
    SELECT 
      im.ins_name, 
      im.ins_code, 
      im.ins_district,
      im.ins_sanctioned_intake,
      DATE(sm.created_at) as report_date,
      SUM(CASE WHEN sm.admission_type LIKE 'First Year%' THEN 1 ELSE 0 END) as fy_reg,
      SUM(CASE WHEN sm.admission_type LIKE 'First Year%' AND ${payCase} THEN 1 ELSE 0 END) as fy_pay,
      SUM(CASE WHEN sm.admission_type = 'Part Time' THEN 1 ELSE 0 END) as pt_reg,
      SUM(CASE WHEN sm.admission_type = 'Part Time' AND ${payCase} THEN 1 ELSE 0 END) as pt_pay,
      SUM(CASE WHEN sm.admission_type = 'Lateral Entry' THEN 1 ELSE 0 END) as le_reg,
      SUM(CASE WHEN sm.admission_type = 'Lateral Entry' AND ${payCase} THEN 1 ELSE 0 END) as le_pay
    FROM institution_master im
    LEFT JOIN student_master sm ON sm.college_choices LIKE CONCAT('%"', im.ins_code, '"%') AND (${whereClause})
    WHERE ${imWhere}
    GROUP BY im.ins_code, im.ins_name, im.ins_district, im.ins_sanctioned_intake, DATE(sm.created_at)
    ORDER BY im.ins_code ASC, DATE(sm.created_at) ASC
  `;

  console.log('[College Wise Report] SQL:', query);
  console.log('[College Wise Report] Params:', [...params, ...imParams]);

  const [rows] = await db.query(query, [...params, ...imParams]);

  return rows.map(r => ({
    collegeName: r.ins_name,
    collegeCode: r.ins_code,
    district: r.ins_district || '—',
    intake: r.ins_sanctioned_intake,
    date: r.report_date ? formatDateLabel(r.report_date) : '—',
    fyReg: Number(r.fy_reg) || 0,
    fyPay: Number(r.fy_pay) || 0,
    ptReg: Number(r.pt_reg) || 0,
    ptPay: Number(r.pt_pay) || 0,
    leReg: Number(r.le_reg) || 0,
    lePay: Number(r.le_pay) || 0
  }));
};

/** 7. Detailed College Report (Student-wise list) */
exports.fetchDetailedCollegeReport = async (params, insCodeFilter = null) => {
  const { 
    page = 1, 
    limit = 10, 
    search, 
    sortBy = 'application_date', 
    sortOrder = 'DESC',
    appStatus,
    dateFrom,
    dateTo
  } = params;

  let whereParts = ['1=1'];
  let sqlParams = [];

  // Filter by College (JSON contains)
  if (insCodeFilter) {
    whereParts.push('JSON_CONTAINS(college_choices, JSON_QUOTE(?))');
    sqlParams.push(String(insCodeFilter).trim());
  }

  // Generic Filters
  if (appStatus && appStatus !== 'All') { 
    if (appStatus === 'Draft') {
      whereParts.push("(application_status IS NULL OR TRIM(application_status) = '')");
    } else {
      whereParts.push('application_status = ?'); 
      sqlParams.push(appStatus); 
    }
  }
  
  if (dateFrom) { whereParts.push('application_date >= ?'); sqlParams.push(dateFrom); }
  if (dateTo) { whereParts.push('application_date <= ?'); sqlParams.push(dateTo); }

  // Global Search
  if (search) {
    whereParts.push(`(
      application_number LIKE ? OR 
      name LIKE ? OR 
      mobile_number LIKE ? OR 
      emis_number LIKE ? OR 
      community LIKE ? OR 
      district LIKE ?
    )`);
    const s = `%${search}%`;
    sqlParams.push(s, s, s, s, s, s);
  }

  const whereClause = whereParts.join(' AND ');
  const offset = (Number(page) - 1) * Number(limit);

  // Sorting whitelist
  const validSortCols = [
    'application_number', 'name', 'gender', 'dob', 'mobile_number', 
    'emis_number', 'community', 'district', 'application_date', 'application_status'
  ];
  const finalSortBy = validSortCols.includes(sortBy) ? sortBy : 'application_date';
  const finalSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const selectCols = [
    'application_number', 'name', 'gender', 'dob', 'mobile_number', 'alternate_mobile_number', 
    'emis_number', 'aadhar_number', 'community', 'district', 'ex_servicemen', 'eminent_sports', 'differently_abled',
    'sslc_subject1', 'sslc_subject1_obtained_mark', 'sslc_subject2', 'sslc_subject2_obtained_mark', 'sslc_subject3', 'sslc_subject3_obtained_mark', 'sslc_subject4', 'sslc_subject4_obtained_mark', 'sslc_subject5', 'sslc_subject5_obtained_mark', 'sslc_total_marks',
    'iti_subject1', 'iti_subject1_obtained_mark', 'iti_subject2', 'iti_subject2_obtained_mark', 'iti_subject3', 'iti_subject3_obtained_mark', 'iti_subject4', 'iti_subject4_obtained_mark', 'iti_subject5', 'iti_subject5_obtained_mark', 'iti_total_marks',
    'hsc_subject1', 'hsc_subject1_obtained_mark', 'hsc_subject2', 'hsc_subject2_obtained_mark', 'hsc_subject3', 'hsc_subject3_obtained_mark', 'hsc_subject4', 'hsc_subject4_obtained_mark', 'hsc_subject5', 'hsc_subject5_obtained_mark', 'hsc_subject6', 'hsc_subject6_obtained_mark', 'hsc_total_marks',
    'application_date', "COALESCE(NULLIF(TRIM(application_status), ''), 'Draft') AS application_status"
  ];

  const query = `
    SELECT ${selectCols.join(', ')}
    FROM college_report
    WHERE ${whereClause}
    ORDER BY ${finalSortBy} ${finalSortOrder}
    LIMIT ? OFFSET ?
  `;

  const [rows] = await db.query(query, [...sqlParams, Number(limit), offset]);
  const [countRes] = await db.query(`SELECT COUNT(*) as total FROM college_report WHERE ${whereClause}`, sqlParams);

  return {
    rows: rows.map(r => ({
      ...r,
      dob: formatDateLabel(r.dob),
      application_date: formatDateLabel(r.application_date),
      // NA logic for qualifications
      hasSSLC: !!(r.sslc_subject1 || r.sslc_subject2 || r.sslc_total_marks),
      hasITI: !!(r.iti_subject1 || r.iti_subject2 || r.iti_total_marks),
      hasHSC: !!(r.hsc_subject1 || r.hsc_subject2 || r.hsc_total_marks)
    })),
    total: countRes[0].total
  };
};

/** 8. Build Detailed College Report XLSX Buffer */
exports.buildDetailedCollegeReportXlsx = (rows, insCode = null) => {
  const heading = [['college wise report - total application']];
  const timestamp = [[`Exported Date & Time: ${new Date().toLocaleString('en-IN')}`]];
  const spacer = [[]];

  const headers = [
    'S.No', 'Application Number', 'Name', 'Gender', 'DOB', 'Mobile Number', 'Alternate Mobile Number', 
    'EMIS Number', 'Aadhar Number', 'Community', 'District', 'Ex Servicemen', 'Eminent Sports', 'Differently Abled', 
    'SSLC Subjects & Marks', 'SSLC Total', 'ITI Subjects & Marks', 'ITI Total', 'HSC Subjects & Marks', 
    'HSC Total', 'Application Date', 'Application Status'
  ];

  const dataRows = rows.map((r, idx) => {
    const formatMarks = (prefix, count, has) => {
      if (!has) return 'NA';
      let lines = [];
      for (let i = 1; i <= count; i++) {
        const sub = r[`${prefix}_subject${i}`];
        const mark = r[`${prefix}_subject${i}_obtained_mark`];
        if (sub && mark !== null && mark !== undefined) {
          lines.push(`${sub} - ${mark}`);
        }
      }
      return lines.length > 0 ? lines.join(', ') : 'NA';
    };

    return [
      idx + 1,
      r.application_number || 'NA',
      r.name || 'NA',
      r.gender || 'NA',
      r.dob || 'NA',
      r.mobile_number || 'NA',
      r.alternate_mobile_number || 'NA',
      r.emis_number || 'NA',
      r.aadhar_number || 'NA',
      r.community || 'NA',
      r.district || 'NA',
      r.ex_servicemen || 'NA',
      r.eminent_sports || 'NA',
      r.differently_abled || 'NA',
      formatMarks('sslc', 5, r.hasSSLC),
      r.hasSSLC ? (r.sslc_total_marks || '0') : 'NA',
      formatMarks('iti', 5, r.hasITI),
      r.hasITI ? (r.iti_total_marks || '0') : 'NA',
      formatMarks('hsc', 6, r.hasHSC),
      r.hasHSC ? (r.hsc_total_marks || '0') : 'NA',
      r.application_date || 'NA',
      r.application_status || 'NA'
    ];
  });

  const wsData = [...heading, ...timestamp, ...spacer, headers, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // Set column widths
  ws['!cols'] = [
    { wch: 6 }, { wch: 20 }, { wch: 25 }, { wch: 10 }, { wch: 12 }, { wch: 15 }, { wch: 15 }, 
    { wch: 20 }, { wch: 20 }, { wch: 12 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, 
    { wch: 50 }, { wch: 10 }, { wch: 50 }, { wch: 10 }, { wch: 50 }, { wch: 10 }, { wch: 15 }, { wch: 15 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'College Report');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  
  // Format filename date as DD-MM-YYYY
  const now = new Date();
  const dateStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  
  const filename = insCode 
    ? `college_${insCode}_report_${dateStr}.xlsx` 
    : `college_report_${dateStr}.xlsx`;

  return { buffer: buf, filename };
};

