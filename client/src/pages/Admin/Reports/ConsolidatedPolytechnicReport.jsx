import React, { useState, useEffect, useCallback } from 'react';
import MainLayout from '../../../components/layout/MainLayout';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  Search, 
  RotateCcw, 
  Calendar, 
  FileText,
  FileSpreadsheet,
  Loader2
} from 'lucide-react';
import DataTable from '../../../components/DataTable';
import * as XLSX from 'xlsx';
import { formatDate, formatDateTime } from '../../../utils/dateUtils';

const ConsolidatedPolytechnicReport = () => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [filters, setFilters] = useState({
    dateFrom: '',
    dateTo: '',
    submittedOnly: false
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.append('dateTo', filters.dateTo);
      if (filters.submittedOnly) params.append('submittedOnly', 'true');

      const res = await axios.get(`/api/admin/reports/consolidated-polytechnic?${params.toString()}`, { withCredentials: true });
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
    axios.get(`/api/admin/reports/consolidated-polytechnic?${params.toString()}`, { withCredentials: true })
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

    // 1. Process Data: Pivot by Type and Date
    const uniqueDates = [...new Set(data.map(item => item.date))].sort((a, b) => {
      // Sort dates correctly (dd-mm-yyyy)
      const parseDate = (s) => {
        const [d, m, y] = s.split('-').map(Number);
        return new Date(y, m - 1, d);
      };
      return parseDate(a) - parseDate(b);
    });

    const admissionTypes = ["First Year", "Lateral Entry", "Part Time"];
    
    // Create a data map for easy lookup: map[type][date] = { reg, pay }
    const dataMap = {};
    admissionTypes.forEach(type => {
      dataMap[type] = {};
      uniqueDates.forEach(date => {
        dataMap[type][date] = { reg: 0, pay: 0 };
      });
    });

    data.forEach(item => {
      if (dataMap[item.admissionType] && dataMap[item.admissionType][item.date]) {
        dataMap[item.admissionType][item.date] = {
          reg: Number(item.totalRegistrationCount) || 0,
          pay: Number(item.paymentDoneCount) || 0
        };
      }
    });

    // 2. Build Worksheet Data (AOA)
    const numDates = uniqueDates.length;
    const totalCols = 2 + (numDates * 2) + 2; // Sl.No, Diploma, (Dates * 2), Till Date (Reg + Pay)

    const headingMain = new Array(totalCols).fill("");
    headingMain[0] = 'DIRECTORATE OF TECHNICAL EDUCATION - 600 025';

    const subHeading = new Array(totalCols).fill("");
    subHeading[0] = 'GOVERNMENT POLYTECHNIC COLLEGES - REGISTRATION DETAILS-2026-2027';

    const filterInfo = [
      [`From Date : ${filters.dateFrom ? formatDate(filters.dateFrom) : 'All'}`],
      [`To Date : ${filters.dateTo ? formatDate(filters.dateTo) : 'All'}`],
      [`Application Status : ${filters.submittedOnly ? 'Submitted Only' : 'All'}`],
      [`Exported Date & Time : ${formatDateTime(new Date())}`]
    ];

    // Header Row 1: Dates + Till Date
    const headerRow1 = ["Sl. No.", "Diploma"];
    uniqueDates.forEach(date => {
      const dottedDate = date.replace(/-/g, '.');
      headerRow1.push(`As on ${dottedDate}`, "");
    });
    headerRow1.push("Till Date", "");

    // Header Row 2: Reg/Pay labels
    const headerRow2 = ["", ""];
    uniqueDates.forEach(() => {
      headerRow2.push("Total Registration", "Payment Done");
    });
    headerRow2.push("Total Registration", "Payment Done");

    // Table Data Rows (with Till Date totals per admission type)
    const dataRows = admissionTypes.map((type, idx) => {
      const row = [idx + 1, type];
      let tillDateReg = 0;
      let tillDatePay = 0;
      uniqueDates.forEach(date => {
        const d = dataMap[type][date];
        row.push(d.reg, d.pay);
        tillDateReg += d.reg;
        tillDatePay += d.pay;
      });
      row.push(tillDateReg, tillDatePay);
      return row;
    });

    // Footer Total Row (with Till Date grand totals)
    const footerRow = ["", "Total"];
    let grandTotalReg = 0;
    let grandTotalPay = 0;
    uniqueDates.forEach(date => {
      let colReg = 0;
      let colPay = 0;
      admissionTypes.forEach(type => {
        colReg += dataMap[type][date].reg;
        colPay += dataMap[type][date].pay;
      });
      footerRow.push(colReg, colPay);
      grandTotalReg += colReg;
      grandTotalPay += colPay;
    });
    footerRow.push(grandTotalReg, grandTotalPay);

    const worksheetData = [
      headingMain,
      subHeading,
      ...filterInfo,
      [], // Spacer
      headerRow1,
      headerRow2,
      ...dataRows,
      footerRow
    ];

    const ws = XLSX.utils.aoa_to_sheet(worksheetData);

    // 3. Apply Merges
    const tableHeaderStartRow = 6; // Row index for headerRow1 (0-indexed: 0,1,2,3,4, 5=spacer, 6=headerRow1)
    
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } }, // Main Heading
      { s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } }, // Sub Heading
      { s: { r: tableHeaderStartRow, c: 0 }, e: { r: tableHeaderStartRow + 1, c: 0 } }, // Sl.No vertical
      { s: { r: tableHeaderStartRow, c: 1 }, e: { r: tableHeaderStartRow + 1, c: 1 } }  // Diploma vertical
    ];

    // Merge Date headers horizontally
    for (let i = 0; i < numDates; i++) {
      const startCol = 2 + (i * 2);
      merges.push({ s: { r: tableHeaderStartRow, c: startCol }, e: { r: tableHeaderStartRow, c: startCol + 1 } });
    }

    // Merge "Till Date" header horizontally
    const tillDateStartCol = 2 + (numDates * 2);
    merges.push({ s: { r: tableHeaderStartRow, c: tillDateStartCol }, e: { r: tableHeaderStartRow, c: tillDateStartCol + 1 } });

    ws['!merges'] = merges;

    // Set column widths
    const colWidths = [
      { wch: 8 },  // Sl.No
      { wch: 22 }, // Diploma
    ];
    for (let i = 0; i < numDates * 2; i++) {
      colWidths.push({ wch: 18 });
    }
    // Till Date columns
    colWidths.push({ wch: 18 }, { wch: 18 });
    ws['!cols'] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "daily report");

    const fileName = `Polytechnic_Registration_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
    toast.success("Excel exported successfully");
  };

  const columns = [
    {
      header: "S.No",
      accessor: "sno",
      width: "80px",
      render: (_, __, i) => <span className="text-slate-400 font-mono text-xs">{i + 1}.</span>
    },
    {
      header: "Admission Type",
      accessor: "admissionType",
      width: "200px",
      render: (val) => <span className="font-bold text-slate-800 text-xs">{val}</span>
    },
    {
      header: "Date",
      accessor: "date",
      width: "150px",
      render: (val) => <span className="text-xs font-medium text-slate-600">{val}</span>
    },
    {
      header: "Total Registration Count",
      accessor: "totalRegistrationCount",
      width: "180px",
      render: (val) => (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-black text-xs min-w-[40px]">
          {val}
        </span>
      )
    },
    {
      header: "Payment Done Count",
      accessor: "paymentDoneCount",
      width: "180px",
      render: (val) => (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-black text-xs min-w-[40px]">
          {val}
        </span>
      )
    }
  ];

  return (
    <MainLayout role="admin">
      <div className="space-y-8 animate-in fade-in duration-700 pb-20">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Consolidated Polytechnic Report</h1>
            <p className="text-slate-500 text-sm font-medium">Date-wise registration and payment summary</p>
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
            rowKey={(row) => `${row.admissionType}-${row.date}`}
            columns={columns}
            data={data}
            isLoading={loading}
            stickyHeader={true}
            responsive={true}
            pagination={true}
            pageSize={15}
            showSelection={false}
            emptyMessage="No registration records found for the selected dates"
            className="border-none shadow-none"
          />
          
          {data.length > 0 && !loading && (
            <div className="bg-slate-50/50 border-t border-slate-100 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-8">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Registered</span>
                  <span className="text-lg font-black text-blue-600">
                    {data.reduce((sum, item) => sum + Number(item.totalRegistrationCount), 0)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Payments</span>
                  <span className="text-lg font-black text-emerald-600">
                    {data.reduce((sum, item) => sum + Number(item.paymentDoneCount), 0)}
                  </span>
                </div>
              </div>
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-white px-4 py-2 rounded-xl border border-slate-100">
                Summary of {data.length} Rows
              </div>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
};

export default ConsolidatedPolytechnicReport;
