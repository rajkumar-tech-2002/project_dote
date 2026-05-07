import React, { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../../components/layout/MainLayout';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  Search, 
  RotateCcw, 
  Calendar, 
  FileSpreadsheet,
  Loader2,
  Table as TableIcon
} from 'lucide-react';
import DataTable from '../../../components/DataTable';
import * as XLSX from 'xlsx';
import { formatDate, formatDateTime } from '../../../utils/dateUtils';

const ConsolidatedCollegeWiseReport = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [filters, setFilters] = useState({
    dateFrom: '',
    dateTo: '',
    submittedOnly: false
  });
  const [exportType, setExportType] = useState('fy_pt'); // 'fy_pt' or 'le'

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.append('dateTo', filters.dateTo);
      if (filters.submittedOnly) params.append('submittedOnly', 'true');

      const res = await axios.get(`/api/admin/reports/consolidated-college-wise?${params.toString()}`, { withCredentials: true });
      if (res.data.success) {
        setData(res.data.rows);
      }
    } catch (e) {
      console.error('Failed to fetch report data', e);
      toast.error('Failed to load report data');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchData();
  }, []);

  const handleSearch = () => {
    fetchData();
  };

  const handleReset = () => {
    const resetFilters = { dateFrom: '', dateTo: '', submittedOnly: false };
    setFilters(resetFilters);
    const params = new URLSearchParams();
    axios.get(`/api/admin/reports/consolidated-college-wise?${params.toString()}`, { withCredentials: true })
      .then(res => {
        if (res.data.success) setData(res.data.rows);
      })
      .catch(err => console.error(err));
  };

  const handleExport = () => {
    if (data.length === 0) {
      toast.info("No data available to export");
      return;
    }

    // 1. Process Data: Pivot by College and Date
    const uniqueDates = [...new Set(data.filter(item => item.date !== '—').map(item => item.date))].sort((a, b) => {
      const parseDate = (s) => {
        const [d, m, y] = s.split('-').map(Number);
        return new Date(y, m - 1, d);
      };
      return parseDate(a) - parseDate(b);
    });

    const collegesMap = {};
    data.forEach(item => {
      if (!collegesMap[item.collegeCode]) {
        collegesMap[item.collegeCode] = {
          name: item.collegeName,
          code: item.collegeCode,
          district: item.district,
          intake: item.intake,
          dates: {}
        };
      }
      if (item.date !== '—') {
        collegesMap[item.collegeCode].dates[item.date] = {
          fyReg: item.fyReg, fyPay: item.fyPay,
          ptReg: item.ptReg, ptPay: item.ptPay,
          leReg: item.leReg, lePay: item.lePay
        };
      }
    });

    const sortedColleges = Object.values(collegesMap).sort((a, b) => a.code.localeCompare(b.code));

    // 2. Build Worksheet Data (AOA)
    const isFYPT = exportType === 'fy_pt';
    const subColsPerDate = isFYPT ? 4 : 2; // FY(Reg/Pay) + PT(Reg/Pay) OR LE(Reg/Pay)
    const numDates = uniqueDates.length;
    const totalCols = 5 + (numDates * subColsPerDate) + subColsPerDate;

    const headingMain = new Array(totalCols).fill("");
    headingMain[0] = 'DIRECTORATE OF TECHNICAL EDUCATION, CHENNAI 600 025.';

    const typeLabel = isFYPT ? 'FIRST YEAR & PART TIME' : 'LATERAL ENTRY';
    const subHeading = new Array(totalCols).fill("");
    subHeading[0] = `GOVERNMENT POLYTECHNIC COLLEGES - ONLINE - REGISTRATION (${typeLabel}) ADMISSION DETAILS 2026-2027`;

    const filterRows = [
      [`From Date : ${filters.dateFrom ? formatDate(filters.dateFrom) : 'All'}`, "", "", "", "", "", ""],
      [`To Date : ${filters.dateTo ? formatDate(filters.dateTo) : 'All'}`, "", "", "", "", "", ""],
      [`Application Status : ${filters.submittedOnly ? 'Submitted Only' : 'All'}`, "", "", "", "", "", ""],
      [`Exported Date & Time : ${formatDateTime(new Date())}`, "", "", "", "", "", ""]
    ];

    // Table Headers
    const h1 = ["Sl. No.", "District", "C Code", "College Name", isFYPT ? "Sanctioned intake" : "Admissible Strength"];
    uniqueDates.forEach(date => {
      h1.push(`As on ${date.replace(/-/g, '.')}`);
      for (let i = 1; i < subColsPerDate; i++) h1.push("");
    });
    h1.push("Total");
    for (let i = 1; i < subColsPerDate; i++) h1.push("");

    const h2 = ["", "", "", "", ""];
    uniqueDates.forEach(() => {
      if (isFYPT) {
        h2.push("First Year", "", "Part time", "");
      } else {
        h2.push("Lateral", "");
      }
    });
    if (isFYPT) {
      h2.push("First Year", "", "Part time", "");
    } else {
      h2.push("Lateral", "");
    }

    const h3 = ["", "", "", "", ""];
    uniqueDates.forEach(() => {
      if (isFYPT) {
        h3.push("Total Registration", "Payment Done", "Total Registration", "Payment Done");
      } else {
        h3.push("Total Registration", "Payment Done");
      }
    });
    if (isFYPT) {
      h3.push("Total Registration", "Payment Done", "Total Registration", "Payment Done");
    } else {
      h3.push("Total Registration", "Payment Done");
    }

    // Rows
    const dataRows = sortedColleges.map((col, idx) => {
      const row = [idx + 1, col.district, col.code, col.name, col.intake];
      let tFyReg = 0, tFyPay = 0, tPtReg = 0, tPtPay = 0, tLeReg = 0, tLePay = 0;

      uniqueDates.forEach(date => {
        const d = col.dates[date] || { fyReg: 0, fyPay: 0, ptReg: 0, ptPay: 0, leReg: 0, lePay: 0 };
        if (isFYPT) {
          row.push(d.fyReg, d.fyPay, d.ptReg, d.ptPay);
          tFyReg += d.fyReg; tFyPay += d.fyPay; tPtReg += d.ptReg; tPtPay += d.ptPay;
        } else {
          row.push(d.leReg, d.lePay);
          tLeReg += d.leReg; tLePay += d.lePay;
        }
      });

      if (isFYPT) {
        row.push(tFyReg, tFyPay, tPtReg, tPtPay);
      } else {
        row.push(tLeReg, tLePay);
      }
      return row;
    });

    // Total Row
    const footer = ["", "", "", "TOTAL"]; // Sl.No, Dist, Code, Name(Label)
    const colTotals = new Array(totalCols - 4).fill(0); // Start from intake col (index 4)
    dataRows.forEach(row => {
      for (let i = 4; i < totalCols; i++) {
        colTotals[i - 4] += Number(row[i]) || 0;
      }
    });
    footer.push(...colTotals);

    const worksheetData = [
      headingMain,
      subHeading,
      ...filterRows,
      [],
      h1,
      h2,
      h3,
      ...dataRows,
      footer
    ];

    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    
    // Merges
    const headerStart = 6;
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } },
      { s: { r: headerStart, c: 0 }, e: { r: headerStart + 2, c: 0 } }, // Sl No
      { s: { r: headerStart, c: 1 }, e: { r: headerStart + 2, c: 1 } }, // Dist
      { s: { r: headerStart, c: 2 }, e: { r: headerStart + 2, c: 2 } }, // Code
      { s: { r: headerStart, c: 3 }, e: { r: headerStart + 2, c: 3 } }, // Name
      { s: { r: headerStart, c: 4 }, e: { r: headerStart + 2, c: 4 } }, // Intake
    ];

    for (let i = 0; i <= numDates; i++) {
      const c = 5 + (i * subColsPerDate);
      merges.push({ s: { r: headerStart, c: c }, e: { r: headerStart, c: c + subColsPerDate - 1 } });
      if (isFYPT) {
        merges.push({ s: { r: headerStart + 1, c: c }, e: { r: headerStart + 1, c: c + 1 } });
        merges.push({ s: { r: headerStart + 1, c: c + 2 }, e: { r: headerStart + 1, c: c + 3 } });
      }
    }

    ws['!merges'] = merges;
    ws['!cols'] = [{ wch: 6 }, { wch: 15 }, { wch: 8 }, { wch: 35 }, { wch: 12 }, ...new Array(totalCols - 5).fill({ wch: 15 })];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isFYPT ? "first year & part time" : "Lateral");
    XLSX.writeFile(wb, `College_Wise_Report_${typeLabel.replace(/ /g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Excel exported successfully");
  };

  const columns = [
    {
      header: "S.No",
      accessor: "sno",
      width: "60px",
      render: (_, __, i) => <span className="text-slate-400 font-mono text-xs">{i + 1}.</span>
    },
    {
      header: "District",
      accessor: "district",
      width: "120px",
      render: (val) => <span className="text-xs font-medium text-slate-600">{val}</span>
    },
    {
      header: "College Name",
      accessor: "collegeName",
      width: "250px",
      render: (val, row) => (
        <div className="flex flex-col">
          <span className="font-bold text-slate-800 text-xs">{val}</span>
          <span className="text-[10px] text-blue-500 font-bold">{row.collegeCode}</span>
        </div>
      )
    },
    {
      header: "Sanctioned Intake",
      accessor: "intake",
      width: "120px",
      render: (val) => <span className="text-xs font-black text-slate-700">{val || 0}</span>
    },
    {
      header: "Date",
      accessor: "date",
      width: "110px",
      render: (val) => <span className="text-xs text-slate-500 font-medium">{val}</span>
    },
    {
      header: "FY Register",
      accessor: "fyReg",
      width: "100px",
      render: (val) => <span className="text-xs font-bold text-blue-600">{val || 0}</span>
    },
    {
      header: "FY Payment",
      accessor: "fyPay",
      width: "100px",
      render: (val) => <span className="text-xs font-bold text-emerald-600">{val || 0}</span>
    },
    {
      header: "PT Register",
      accessor: "ptReg",
      width: "100px",
      render: (val) => <span className="text-xs font-bold text-blue-600">{val || 0}</span>
    },
    {
      header: "PT Payment",
      accessor: "ptPay",
      width: "100px",
      render: (val) => <span className="text-xs font-bold text-emerald-600">{val || 0}</span>
    },
    {
      header: "LE Register",
      accessor: "leReg",
      width: "100px",
      render: (val) => <span className="text-xs font-bold text-blue-600">{val || 0}</span>
    },
    {
      header: "LE Payment",
      accessor: "lePay",
      width: "100px",
      render: (val) => <span className="text-xs font-bold text-emerald-600">{val || 0}</span>
    }
  ];

  return (
    <MainLayout role="admin">
      <div className="space-y-8 animate-in fade-in duration-700 pb-20">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Consolidated Registration College Wise</h1>
            <p className="text-slate-500 text-sm font-medium">Institution-wise registration and payment breakdown</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50 p-6 lg:p-8">
          <div className="flex flex-wrap items-end gap-6 lg:gap-8">
            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">From Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input 
                  type="date" 
                  value={filters.dateFrom}
                  onChange={(e) => setFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
                  className="bg-slate-50 border-none rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all min-w-[180px]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">To Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input 
                  type="date" 
                  value={filters.dateTo}
                  onChange={(e) => setFilters(prev => ({ ...prev, dateTo: e.target.value }))}
                  className="bg-slate-50 border-none rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all min-w-[180px]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Export Mode</label>
              <div className="flex items-center bg-slate-50 p-1 rounded-xl h-[42px]">
                <button 
                  onClick={() => setExportType('fy_pt')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${exportType === 'fy_pt' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  FY & PT
                </button>
                <button 
                  onClick={() => setExportType('le')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${exportType === 'le' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  LATERAL
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 justify-center pb-1">
              <label className="flex items-center gap-3 cursor-pointer group bg-slate-50 px-4 py-2.5 rounded-xl border border-transparent hover:border-blue-200 transition-all">
                <input 
                  type="checkbox" 
                  checked={filters.submittedOnly}
                  onChange={(e) => setFilters(prev => ({ ...prev, submittedOnly: e.target.checked }))}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 transition-all"
                />
                <span className="text-xs font-bold text-slate-600 group-hover:text-blue-600 transition-colors">Submitted Only</span>
              </label>
            </div>

            <div className="flex items-center gap-3 ml-auto">
              <button 
                onClick={handleSearch}
                disabled={loading}
                className="flex items-center gap-2.5 px-8 py-3 rounded-2xl bg-blue-600 text-white text-xs font-black shadow-xl shadow-blue-500/20 hover:bg-blue-700 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                SEARCH
              </button>
              <button 
                onClick={handleReset}
                disabled={loading}
                className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-slate-100 text-slate-500 text-xs font-black hover:bg-slate-200 hover:text-slate-700 transition-all disabled:opacity-50"
              >
                <RotateCcw size={16} />
                RESET
              </button>
              <div className="h-10 w-px bg-slate-200 mx-1"></div>
              <button 
                onClick={handleExport}
                disabled={loading || data.length === 0}
                className="p-3 rounded-2xl bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white shadow-lg shadow-emerald-500/5 transition-all disabled:opacity-50"
                title="Export to Excel"
              >
                <FileSpreadsheet size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Table Area */}
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden flex flex-col min-h-[400px]">
          <DataTable
            rowKey={(row) => `${row.collegeCode}-${row.date}`}
            columns={columns}
            data={data}
            isLoading={loading}
            stickyHeader={true}
            responsive={true}
            pagination={true}
            pageSize={20}
            showSelection={false}
            emptyMessage="No college-wise records found for the selected dates"
            className="border-none shadow-none"
          />

          {data.length > 0 && !loading && (
            <div className="bg-slate-50/50 border-t border-slate-100 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-8">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Intake</span>
                  <span className="text-lg font-black text-slate-700">
                    {/* Only unique colleges intake to avoid double counting if grouped by date, 
                        but here data might have multiple rows per college if dates vary.
                        We'll sum the visible rows' intake or unique colleges.
                        Assuming the user wants total visible intake. */}
                    {[...new Set(data.map(i => i.collegeCode))].reduce((sum, code) => {
                      const col = data.find(item => item.collegeCode === code);
                      return sum + (Number(col.intake) || 0);
                    }, 0)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total FY Registered</span>
                  <span className="text-lg font-black text-blue-600">
                    {data.reduce((sum, item) => sum + Number(item.fyReg), 0)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total LE Registered</span>
                  <span className="text-lg font-black text-blue-600">
                    {data.reduce((sum, item) => sum + Number(item.leReg), 0)}
                  </span>
                </div>
              </div>
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white px-4 py-2 rounded-xl border border-slate-100">
                Data for {new Set(data.map(i => i.collegeCode)).size} Institutions
              </div>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
};

export default ConsolidatedCollegeWiseReport;
