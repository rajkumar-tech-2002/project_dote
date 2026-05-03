const db = require('../config/db.config');
const XLSX = require('xlsx');

// Updated to strictly match your student_master table
const PAYMENT_AMOUNT_COL = 'payment_amount';
const APP_STATUS_COL = 'application_status';
const SUCCESS_PAYMENT_STATES = ['paid', 'success', 'successful', 'completed', 'captured', 'submitted', 'verified'];

exports.TYPE_LABELS = {
  date: 'Date',
  gender: 'Gender',
  community: 'Community',
  admission_type: 'Admission Type',
  college: 'College',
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
  return { dateFrom, dateTo, submittedOnly, paidOnly };
};

/** 2. Legacy Report Logic (Maintained for individual tab support) */
exports.fetchReportData = async (type, filters, insCodeFilter = null) => {
  let whereParts = ['1=1'];
  let params = [];

  if (filters.submittedOnly) {
    whereParts.push('application_no IS NOT NULL');
  }
  if (filters.dateFrom) {
    whereParts.push('DATE(created_at) >= ?');
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    whereParts.push('DATE(created_at) <= ?');
    params.push(filters.dateTo);
  }
  if (filters.paidOnly) {
    const successStates = SUCCESS_PAYMENT_STATES.map(s => `'${s}'`).join(', ');
    whereParts.push(`LOWER(COALESCE(${APP_STATUS_COL}, '')) IN (${successStates})`);
  }
  if (insCodeFilter) {
    whereParts.push('college_choices LIKE ?');
    params.push(`%${insCodeFilter}%`);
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
    const [insts] = await db.query('SELECT ins_code, ins_name FROM institution_master WHERE ins_code IN (?)', [codes]);
    const meta = new Map(insts.map(i => [i.ins_code, i.ins_name]));
    const rows = [...codeMap.entries()]
      .map(([code, count]) => ({ label: meta.has(code) ? `${meta.get(code)} (${code})` : code, count }))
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
  const { dateFrom, dateTo, submittedOnly, paidOnly, gender, college, district, hostel, appType, search, page = 1, limit = 10 } = params;

  let whereParts = ['1=1'];
  let sqlParams = [];

  if (submittedOnly === 'true' || submittedOnly === '1') whereParts.push('application_no IS NOT NULL');
  if (dateFrom) { whereParts.push('DATE(created_at) >= ?'); sqlParams.push(dateFrom); }
  if (dateTo) { whereParts.push('DATE(created_at) <= ?'); sqlParams.push(dateTo); }
  if (gender) { whereParts.push('gender = ?'); sqlParams.push(gender); }
  if (district) { whereParts.push('civic_native = ?'); sqlParams.push(district); }
  if (hostel) { whereParts.push('hostel_choice = ?'); sqlParams.push(hostel === 'Yes' ? 'yes' : 'no'); }
  if (appType) { whereParts.push('admission_type = ?'); sqlParams.push(appType); }
  
  const targetCode = college || insCodeFilter;
  if (targetCode) { whereParts.push('college_choices LIKE ?'); sqlParams.push(`%${targetCode}%`); }

  if (paidOnly === 'true' || paidOnly === '1') {
    const successStates = SUCCESS_PAYMENT_STATES.map(s => `'${s}'`).join(', ');
    whereParts.push(`LOWER(COALESCE(${APP_STATUS_COL}, '')) IN (${successStates})`);
  }

  if (search) {
    whereParts.push('(student_name LIKE ? OR application_no LIKE ? OR mobile LIKE ?)');
    sqlParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = whereParts.join(' AND ');

  // Table Data (Paginated)
  const offset = (Number(page) - 1) * Number(limit);
  const [rows] = await db.query(
    `SELECT id, application_no, admission_type, student_name, gender, college_choices, civic_native, hostel_choice, application_status, mobile, created_at, payment_amount, payment_order_id
     FROM student_master WHERE ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...sqlParams, Number(limit), offset]
  );

  const [countRes] = await db.query(`SELECT COUNT(*) as total FROM student_master WHERE ${whereClause}`, sqlParams);
  const total = countRes[0].total;

  const processedRows = rows.map(r => {
    let firstChoice = '—';
    try {
      const choices = JSON.parse(r.college_choices);
      if (Array.isArray(choices) && choices.length > 0) firstChoice = choices[0];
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
      paidAmount: r.payment_amount ? `₹${r.payment_amount}` : '—',
      orderId: r.payment_order_id || '—',
      createdAt: formatDateLabel(r.created_at),
      collegeSelected: firstChoice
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
        const [insts] = await db.query('SELECT ins_code, ins_name FROM institution_master WHERE ins_code IN (?)', [codes]);
        const nameMap = new Map(insts.map(i => [i.ins_code, i.ins_name]));
        const collegeList = [...codeMap.entries()]
          .map(([code, count]) => ({ 
            label: nameMap.has(code) ? `${nameMap.get(code)} (${code})` : code, 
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
    { Field: 'Submitted only', Value: filters.submittedOnly ? 'Yes' : 'No' },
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
