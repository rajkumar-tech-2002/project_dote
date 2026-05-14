import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { Download, FileSpreadsheet } from 'lucide-react';
import { toast } from 'react-toastify';
import DataTable from '../../components/DataTable';
import SearchableSelect from '../../components/Common/SearchableSelect';
import { formatSubjectMarks, formatNA } from '../../utils/reportFormatters';

const CollegeReportBase = ({ role = 'admin' }) => {
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  
  // State for pagination, search, and filters
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'application_date', direction: 'desc' });
  
  const [filters, setFilters] = useState({
    appStatus: 'All',
    dateFrom: '',
    dateTo: ''
  });

  // Master data for filters
  const statusOptions = [
    { value: 'All', label: 'All Status' },
    { value: 'Submitted', label: 'Submitted' },
    { value: 'Draft', label: 'Draft' }
  ];

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = role === 'admin' ? '/api/admin/college-report' : '/api/college/college-report';
      const params = {
        page,
        limit,
        search,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        ...filters
      };
      
      const res = await axios.get(endpoint, { params, withCredentials: true });
      if (res.data.success) {
        setData(res.data.rows || []);
        setTotal(res.data.total || 0);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to fetch report');
    } finally {
      setLoading(false);
    }
  }, [role, page, limit, search, sortConfig, filters]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExport = async () => {
    try {
      const endpoint = role === 'admin' ? '/api/admin/college-report/export' : '/api/college/college-report/export';
      const params = { search, ...filters, sortBy: sortConfig.key, sortOrder: sortConfig.direction };
      
      const res = await axios.get(endpoint, { 
        params, 
        responseType: 'blob', 
        withCredentials: true 
      });
      
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // Get filename from header or fallback
      const contentDisposition = res.headers['content-disposition'];
      const now = new Date();
      const dateStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
      let filename = `college_report_${dateStr}.xlsx`;
      
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match) filename = match[1];
      }
      
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      toast.error('Failed to export report');
    }
  };

  const columns = useMemo(() => [
    {
      header: "S.No",
      accessor: "", 
      width: "60px",
      render: (_, __, idx) => <span className="text-slate-400 font-mono text-xs">{idx + 1}.</span>
    },
    {
      header: "Application Number",
      accessor: "application_number",
      sortable: true,
      render: (v) => <span className="font-bold text-blue-600 text-xs">{formatNA(v)}</span>
    },
    {
      header: "Name",
      accessor: "name",
      sortable: true,
      render: (v) => <span className="font-bold text-slate-800 text-xs uppercase">{formatNA(v)}</span>
    },
    { header: "Gender", accessor: "gender", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "DOB", accessor: "dob", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Mobile Number", accessor: "mobile_number", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Alt Mobile", accessor: "alternate_mobile_number", render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "EMIS Number", accessor: "emis_number", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Aadhar Number", accessor: "aadhar_number", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Community", accessor: "community", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "District", accessor: "district", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Ex Servicemen", accessor: "ex_servicemen", render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Eminent Sports", accessor: "eminent_sports", render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { header: "Differently Abled", accessor: "differently_abled", render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    {
      header: "SSLC Subjects & Marks",
      accessor: "sslc_total_marks", 
      render: (_, row) => (
        <div className="whitespace-pre-line text-[11px] font-medium text-slate-600 leading-relaxed py-1">
          {formatSubjectMarks([
            { name: row.sslc_subject1, mark: row.sslc_subject1_obtained_mark },
            { name: row.sslc_subject2, mark: row.sslc_subject2_obtained_mark },
            { name: row.sslc_subject3, mark: row.sslc_subject3_obtained_mark },
            { name: row.sslc_subject4, mark: row.sslc_subject4_obtained_mark },
            { name: row.sslc_subject5, mark: row.sslc_subject5_obtained_mark },
          ])}
        </div>
      )
    },
    { header: "SSLC Total", accessor: "sslc_total_marks", render: (v, row) => <span className="text-xs font-bold text-slate-800">{row.hasSSLC ? formatNA(v) : "NA"}</span> },
    {
      header: "ITI Subjects & Marks",
      accessor: "iti_total_marks",
      render: (_, row) => (
        <div className="whitespace-pre-line text-[11px] font-medium text-slate-600 leading-relaxed py-1">
          {formatSubjectMarks([
            { name: row.iti_subject1, mark: row.iti_subject1_obtained_mark },
            { name: row.iti_subject2, mark: row.iti_subject2_obtained_mark },
            { name: row.iti_subject3, mark: row.iti_subject3_obtained_mark },
            { name: row.iti_subject4, mark: row.iti_subject4_obtained_mark },
            { name: row.iti_subject5, mark: row.iti_subject5_obtained_mark },
          ])}
        </div>
      )
    },
    { header: "ITI Total", accessor: "iti_total_marks", render: (v, row) => <span className="text-xs font-bold text-slate-800">{row.hasITI ? formatNA(v) : "NA"}</span> },
    {
      header: "HSC Subjects & Marks",
      accessor: "hsc_total_marks",
      render: (_, row) => (
        <div className="whitespace-pre-line text-[11px] font-medium text-slate-600 leading-relaxed py-1">
          {formatSubjectMarks([
            { name: row.hsc_subject1, mark: row.hsc_subject1_obtained_mark },
            { name: row.hsc_subject2, mark: row.hsc_subject2_obtained_mark },
            { name: row.hsc_subject3, mark: row.hsc_subject3_obtained_mark },
            { name: row.hsc_subject4, mark: row.hsc_subject4_obtained_mark },
            { name: row.hsc_subject5, mark: row.hsc_subject5_obtained_mark },
            { name: row.hsc_subject6, mark: row.hsc_subject6_obtained_mark },
          ])}
        </div>
      )
    },
    { header: "HSC Total", accessor: "hsc_total_marks", render: (v, row) => <span className="text-xs font-bold text-slate-800">{row.hasHSC ? formatNA(v) : "NA"}</span> },
    { header: "Application Date", accessor: "application_date", sortable: true, render: (v) => <span className="text-xs font-medium text-slate-600">{formatNA(v)}</span> },
    { 
      header: "Status", 
      accessor: "application_status", 
      sortable: true, 
      render: (v) => (
        <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
          v === 'Submitted' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
        }`}>
          {formatNA(v)}
        </span>
      )
    },
  ], []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">College Report</h1>
          <p className="text-slate-500">Student-wise detailed report with marks and qualifications</p>
        </div>
        <button
          onClick={handleExport}
          disabled={loading || data.length === 0}
          className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-2xl font-bold text-sm transition-all shadow-md active:scale-95 disabled:opacity-50"
        >
          <FileSpreadsheet size={18} />
          Export Excel
        </button>
      </div>

      {/* Filters Panel */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-wrap gap-6 items-center">
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</label>
          <select
            value={filters.appStatus}
            onChange={(e) => setFilters(prev => ({ ...prev, appStatus: e.target.value }))}
            className="bg-slate-50 border border-slate-100 py-2.5 px-3 rounded-xl text-xs font-bold focus:outline-none text-slate-700 min-w-[140px]"
          >
            {statusOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">From Date</label>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
            className="bg-slate-50 border border-slate-100 py-2 px-3 rounded-xl text-xs font-bold focus:outline-none text-slate-700"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">To Date</label>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters(prev => ({ ...prev, dateTo: e.target.value }))}
            className="bg-slate-50 border border-slate-100 py-2 px-3 rounded-xl text-xs font-bold focus:outline-none text-slate-700"
          />
        </div>

        <button 
          onClick={() => {
            setFilters({ appStatus: 'All', dateFrom: '', dateTo: '' });
            setSearch('');
          }}
          className="ml-auto text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-blue-600 transition-colors"
        >
          Reset Filters
        </button>
      </div>

      <DataTable
        rowKey={(row, idx) => row.application_number !== 'NA' ? row.application_number : `row-${idx}`}
        columns={columns}
        data={data}
        isLoading={loading}
        serverSide={true}
        totalCount={total}
        currentPage={page}
        pageSize={limit}
        onPageChange={setPage}
        onPageSizeChange={setLimit}
        onSortChange={setSortConfig}
        onSearchChange={setSearch}
        showSelection={false}
        stickyColumnCount={3} // Freeze S.No, App No, and Name
        className="max-h-[75vh]"
        emptyMessage="No student records found matching your filters."
      />
    </div>
  );
};

export default CollegeReportBase;
