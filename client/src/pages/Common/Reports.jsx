import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import ReportChartBlock from '../../components/reports/ReportChartBlock';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
  FileSpreadsheet, 
  FileText, 
  Filter, 
  RefreshCw, 
  BarChart3, 
  Download, 
  Users, 
  MapPin, 
  School, 
  Home, 
  Clock,
  Calendar,
  Search,
  ChevronDown
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import * as XLSX from 'xlsx';
import { formatDateTime } from '../../utils/dateUtils';
import MultiSelect from '../../components/Common/MultiSelect';

const Reports = ({ role }) => {
  const navigate = useNavigate();
  const isAdmin = role === 'admin';
  const apiBase = isAdmin ? '/api/admin/reports' : '/api/college/reports';
  const previewPath = isAdmin ? '/admin/reports/preview' : '/college/reports/preview';
  
  // --- States ---
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState({
    tableData: { rows: [], total: 0, page: 1, limit: 10 },
    charts: { gender: [], hostel: [], district: [], college: [], monthlyTrend: [] }
  });

  // Filter States
  const [filters, setFilters] = useState({
    dateFrom: '',
    dateTo: '',
    gender: '',
    college: [], // Array for multiple select
    district: [], // Array for multiple select
    hostel: '',
    appType: '',
    appStatus: 'all',
    search: '',
    paymentStatus: 'all',
    page: 1,
    limit: 10
  });

  // Master Data for Dropdowns
  const [masterData, setMasterData] = useState({
    districts: [],
    colleges: []
  });

  // --- Fetching Master Data ---
  useEffect(() => {
    const fetchMasters = async () => {
      try {
        const endpoints = [axios.get('/api/master', { withCredentials: true })];
        if (isAdmin) {
          endpoints.push(axios.get('/api/master/colleges', { withCredentials: true }));
        }
        
        const responses = await Promise.all(endpoints);
        const masterRes = responses[0];
        const collegeRes = responses[1];
        
        if (masterRes.data.success) {
          setMasterData(prev => ({ ...prev, districts: masterRes.data.districts || [] }));
        }
        if (collegeRes && collegeRes.data.success) {
          setMasterData(prev => ({ ...prev, colleges: collegeRes.data.colleges || [] }));
        }
      } catch (e) {
        console.error('Failed to fetch filter options', e);
      }
    };
    fetchMasters();
  }, [isAdmin]);

  // --- Debounced Fetching ---
  const fetchTimeout = useRef(null);
  
  const loadUnifiedData = useCallback(async (currentFilters) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(currentFilters).forEach(([key, val]) => {
        if (val !== '' && val !== null && val !== undefined) {
          if (Array.isArray(val)) {
            if (val.length > 0) params.append(key, val.join(','));
          } else {
            params.append(key, val);
          }
        }
      });

      const res = await axios.get(`${apiBase}/unified?${params.toString()}`, { withCredentials: true });
      if (res.data.success) {
        setDashboardData({
          tableData: res.data.tableData,
          charts: res.data.charts
        });
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to load unified reports');
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    if (fetchTimeout.current) clearTimeout(fetchTimeout.current);
    fetchTimeout.current = setTimeout(() => {
      loadUnifiedData(filters);
    }, 500); // 500ms debounce

    return () => clearTimeout(fetchTimeout.current);
  }, [filters, loadUnifiedData]);

  // --- Handlers ---
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setFilters(prev => ({ ...prev, page: newPage }));
  };

  const handlePageSizeChange = (newSize) => {
    setFilters(prev => ({ ...prev, limit: newSize, page: 1 }));
  };

  const handleSearchChange = (val) => {
    setFilters(prev => ({ ...prev, search: val, page: 1 }));
  };

  const getExportColumns = (currentFilters) => {
    const columns = [
      { key: 'createdAt', label: 'Date' },
      { key: 'studentName', label: 'Student Name' },
      { key: 'applicationNo', label: 'Application No' },
      { key: 'mobile', label: 'Contact No' },
    ];

    if (currentFilters.gender) {
      columns.push({ key: 'gender', label: 'Gender' });
    }
    if (currentFilters.appType) {
      columns.push({ key: 'appType', label: 'Admission Type' });
    }
    if (Array.isArray(currentFilters.college) && currentFilters.college.length > 0) {
      columns.push({ key: 'collegeSelected', label: 'Selected College' });
    }
    if (currentFilters.appStatus && currentFilters.appStatus !== 'all') {
      columns.push({ key: 'status', label: 'Application Status' });
    }

    return columns;
  };

  const buildExportRows = (sourceRows, currentFilters) => {
    const exportColumns = getExportColumns(currentFilters);
    return sourceRows.map((row, index) => {
      const exportRow = {
        'Sl.No': index + 1,
      };

      exportColumns.forEach(({ key, label }) => {
        exportRow[label] = row?.[key] || '—';
      });

      return exportRow;
    });
  };

  const handleExport = () => {
    const rows = dashboardData.tableData.rows;
    if (!rows.length) {
      toast.info('No data available to export');
      return;
    }

    try {
      const excelRows = buildExportRows(rows, filters);

      excelRows.push({}); 
      excelRows.push({ 'Sl.No': `Downloaded on: ${formatDateTime(new Date())}` });

      const worksheet = XLSX.utils.json_to_sheet(excelRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Unified Report');
      XLSX.writeFile(workbook, `dote-unified-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success('Excel report downloaded');
    } catch (e) {
      console.error(e);
      toast.error('Export failed');
    }
  };

  const handlePdfExport = () => {
    const rows = dashboardData.tableData.rows;
    if (!rows.length) return;
    navigate(previewPath, {
      state: {
        fileName: `unified-report.pdf`,
        reportData: {
          reportType: 'unified',
          heading: 'FILTERED APPLICATION REPORT',
          tableTitle: 'Student Applications',
          rows,
          exportColumns: getExportColumns(filters),
          exportRows: buildExportRows(rows, filters),
          shortNote: `Unified report with active filters applied. Total records: ${dashboardData.tableData.total}`,
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
          filters: {
            dateFrom: filters.dateFrom,
            dateTo: filters.dateTo,
            gender: filters.gender,
            college: filters.college,
            district: filters.district,
            hostel: filters.hostel,
            appType: filters.appType,
            appStatus: filters.appStatus,
            paymentStatus: filters.paymentStatus,
            search: filters.search,
          },
        },
      },
    });
  };

  // --- Table Columns ---
  const columns = useMemo(() => [
    {
      header: "Sl.No",
      accessor: "id",
      width: "60px",
      render: (_, __, i) => (
        <span className="text-slate-400 font-mono text-xs">
          {((filters.page - 1) * filters.limit) + i + 1}.
        </span>
      )
    },
    {
      header: "Application Details",
      accessor: "applicationNo",
      width: "180px",
      render: (val, row) => (
        <div className="flex flex-col">
          <span className="font-black text-blue-600 text-xs">{val || 'DRAFT'}</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{row.appType || 'Regular'}</span>
        </div>
      )
    },
    {
      header: "Student Name",
      accessor: "studentName",
      sortable: true,
      width: "200px",
      render: (val) => <span className="font-bold text-slate-800">{val || '—'}</span>
    },
    {
      header: "Demographics",
      accessor: "gender",
      width: "140px",
      render: (val, row) => (
        <div className="flex flex-col">
          <span className="text-xs font-bold text-slate-700">{val || '—'}</span>
          <span className="text-[10px] text-slate-400 font-medium">{row.district || '—'}</span>
        </div>
      )
    },
    {
      header: "Selected College",
      accessor: "collegeSelected",
      width: "250px",
      render: (val) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
            <School size={14} className="text-blue-500" />
          </div>
          <span className="text-xs font-bold text-slate-700">{val || '—'}</span>
        </div>
      )
    },
    {
      header: "Hostel",
      accessor: "hostel",
      width: "100px",
      render: (val) => (
        <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase ${val === 'Yes' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-slate-50 text-slate-400 border border-slate-100'}`}>
          {val}
        </span>
      )
    },
    {
      header: "Payment",
      accessor: "paidAmount",
      width: "150px",
      render: (val, row) => (
        <div className="flex flex-col">
          <span className="font-black text-slate-900">{val}</span>
          <span className="text-[9px] text-slate-400 font-mono tracking-tighter truncate max-w-[120px]">{row.orderId || '—'}</span>
        </div>
      )
    },
    {
      header: "Status",
      accessor: "status",
      width: "140px",
      render: (val) => {
        const s = String(val || 'Draft').toLowerCase();
        const colors = s === 'submitted' ? 'bg-blue-600 text-white' : s === 'failed' ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-500';
        return (
          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${colors}`}>
            {val || 'Draft'}
          </span>
        );
      }
    }
  ], [filters.page, filters.limit]);

  return (
    <MainLayout role={role}>
      <div className="space-y-8 animate-in fade-in duration-700 pb-20">
        {/* --- Header Section --- */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold text-slate-900">Admission Report</h1>
            <p className="text-slate-500 max-w-2xl">
              Real-time analytics and detailed records. Use filters to narrow down the dataset.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadUnifiedData(filters)}
              className="group p-2.5 rounded-2xl bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-100 hover:bg-blue-50/50 transition-all shadow-sm"
              title="Refresh Data"
            >
              <RefreshCw size={20} className={loading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'} />
            </button>
            <div className="h-10 w-px bg-slate-200 mx-2 hidden sm:block"></div>
            <button
              onClick={handleExport}
              disabled={loading || !dashboardData.tableData.rows.length}
              className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-slate-900 text-white text-sm font-black shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all disabled:opacity-50"
            >
              <FileSpreadsheet size={18} />
              <span>EXPORT EXCEL</span>
            </button>
            <button
              onClick={handlePdfExport}
              disabled={loading || !dashboardData.tableData.rows.length}
              className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-white border-2 border-slate-900 text-slate-900 text-sm font-black hover:bg-slate-50 transition-all disabled:opacity-50"
            >
              <FileText size={18} />
              <span>PDF</span>
            </button>
          </div>
        </div>

        {/* --- Charts Grid --- */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-6">
          <ChartCard className="xl:col-span-4" icon={<Users className="text-blue-500" />} title="Gender Distribution">
            <ReportChartBlock reportType="gender" rows={dashboardData.charts.gender} loading={loading} summaryOnly={true} hideCard={true} />
          </ChartCard>
          
          {isAdmin && (
            <ChartCard className="xl:col-span-4" icon={<School className="text-emerald-500" />} title="Top Colleges">
              <ReportChartBlock reportType="college" rows={dashboardData.charts.college} loading={loading} summaryOnly={true} hideCard={true} />
            </ChartCard>
          )}

          <ChartCard className="xl:col-span-4" icon={<MapPin className="text-rose-500" />} title="Top Districts">
            <ReportChartBlock reportType="district" rows={dashboardData.charts.district} loading={loading} summaryOnly={true} hideCard={true} />
          </ChartCard>

          <ChartCard className="xl:col-span-4" icon={<Home className="text-amber-500" />} title="Hostel Preference">
            <ReportChartBlock reportType="hostel" rows={dashboardData.charts.hostel} loading={loading} summaryOnly={true} hideCard={true} />
          </ChartCard>

          <ChartCard className="xl:col-span-8" icon={<Clock className="text-purple-500" />} title="Monthly Trend">
            <ReportChartBlock reportType="date" rows={dashboardData.charts.monthlyTrend} loading={loading} summaryOnly={true} hideCard={true} type="line" />
          </ChartCard>
        </div>

        {/* --- Filters Section --- */}
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50 p-6 lg:p-8">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center">
              <Filter size={16} className="text-white" />
            </div>
            <span className="text-sm font-black text-slate-900 uppercase tracking-widest">Dynamic Filters</span>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {/* Date Filters */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">From</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input 
                  type="date" 
                  value={filters.dateFrom} 
                  onChange={e => handleFilterChange('dateFrom', e.target.value)}
                  className="w-full bg-slate-50 border-none rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">To</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input 
                  type="date" 
                  value={filters.dateTo} 
                  onChange={e => handleFilterChange('dateTo', e.target.value)}
                  className="w-full bg-slate-50 border-none rounded-xl pl-9 pr-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
            </div>

            {/* Dropdown Filters */}
            <FilterDropdown 
              label="Gender" 
              value={filters.gender} 
              onChange={val => handleFilterChange('gender', val)}
              options={[
                { value: '', label: 'All Genders' },
                { value: 'Male', label: 'Male' },
                { value: 'Female', label: 'Female' },
                { value: 'Transgender', label: 'Transgender' }
              ]}
            />

            <FilterDropdown 
              label="Admission Type" 
              value={filters.appType} 
              onChange={val => handleFilterChange('appType', val)}
              options={[
                { value: '', label: 'All Types' },
                { value: 'First Year', label: 'First Year' },
                { value: 'Lateral Entry', label: 'Lateral Entry' },
                { value: 'Part Time', label: 'Part Time' }
              ]}
            />

            {isAdmin ? (
              <>
                <MultiSelect
                  label="College"
                  values={filters.college}
                  onChange={val => handleFilterChange('college', val)}
                  placeholder="All Colleges"
                  options={masterData.colleges.map(c => ({ 
                    value: String(c.ins_code), 
                    label: c.display_name || `${c.ins_name} (${c.ins_code})` 
                  }))}
                  className="xl:col-span-1"
                />

                <MultiSelect
                  label="District"
                  values={filters.district}
                  onChange={val => handleFilterChange('district', val)}
                  placeholder="All Districts"
                  options={masterData.districts.map(d => ({ 
                    value: d.district_name, 
                    label: d.district_name 
                  }))}
                  className="xl:col-span-1"
                />
              </>
            ) : (
              <MultiSelect
                label="District"
                values={filters.district}
                onChange={val => handleFilterChange('district', val)}
                placeholder="All Districts"
                options={masterData.districts.map(d => ({ 
                  value: d.district_name, 
                  label: d.district_name 
                }))}
                className="xl:col-span-1"
              />
            )}

            <FilterDropdown 
              label="Hostel" 
              value={filters.hostel} 
              onChange={val => handleFilterChange('hostel', val)}
              options={[
                { value: '', label: 'All' },
                { value: 'Yes', label: 'Yes' },
                { value: 'No', label: 'No' }
              ]}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-6 pt-6 border-t border-slate-50">
            <FilterDropdown 
              label="Application Type" 
              value={filters.appStatus} 
              onChange={val => handleFilterChange('appStatus', val)}
              options={[
                { value: 'all', label: 'All' },
                { value: 'submitted', label: 'Submitted' },
                { value: 'draft', label: 'Draft' }
              ]}
            />

            <FilterDropdown 
              label="Payment Status" 
              value={filters.paymentStatus} 
              onChange={val => handleFilterChange('paymentStatus', val)}
              options={[
                { value: 'all', label: 'All' },
                { value: 'paid', label: 'Paid' },
                { value: 'pending', label: 'Pending' }
              ]}
            />

            <button 
              onClick={() => setFilters({
                ...filters,
                gender: '', college: [], district: [], hostel: '', appType: '', search: '',
                appStatus: 'all',
                paymentStatus: 'all',
                page: 1
              })}
              className="ml-auto text-[10px] font-black text-slate-400 hover:text-rose-500 uppercase tracking-[0.2em] transition-all"
            >
              Reset All Filters
            </button>
          </div>
        </div>

        {/* --- Main Table Section --- */}
        <div className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
          <DataTable
            serverSide={true}
            rowKey="id"
            columns={columns}
            data={dashboardData.tableData.rows}
            totalCount={dashboardData.tableData.total}
            currentPage={filters.page}
            pageSize={filters.limit}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            onSearchChange={handleSearchChange}
            isLoading={loading}
            showToolbar={true}
            showSelection={false}
            stickyColumnCount={2}
            className="border-none shadow-none"
          />
        </div>
      </div>
    </MainLayout>
  );
};

// --- Sub-components for better organization ---

const ChartCard = ({ icon, title, children, className = '' }) => (
  <div className={`bg-white rounded-[2rem] p-5 border border-slate-50 shadow-sm hover:shadow-md transition-all ${className}`}>
    <div className="flex items-center gap-3 mb-4">
      <div className="p-2 rounded-xl bg-slate-50">{icon}</div>
      <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-widest">{title}</h3>
    </div>
    <div className="h-40 flex items-center justify-center">
      {children}
    </div>
  </div>
);

const FilterDropdown = ({ label, value, onChange, options }) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
    <div className="relative">
      <select 
        value={typeof value === 'string' || typeof value === 'number' ? value : ''} 
        onChange={e => onChange(e.target.value)}
        className="w-full bg-slate-50 border-none rounded-xl px-4 py-2.5 text-xs font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 appearance-none cursor-pointer"
      >
        {options.map((opt, idx) => (
          <option key={`${opt.value}-${idx}`} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
    </div>
  </div>
);

export default Reports;
