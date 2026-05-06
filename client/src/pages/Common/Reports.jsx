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
  ChevronDown,
  LayoutDashboard,
  Table as TableIcon,
  ChevronRight,
  ArrowRight,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import * as XLSX from 'xlsx';
import { formatDateTime } from '../../utils/dateUtils';
import { motion, AnimatePresence } from 'framer-motion';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import govtLogo from '../../assets/govt_logo.png';

import { 
  ReportTabs, 
  ReportFilters, 
  LoadingState, 
  EmptyState 
} from '../../components/reports/ReportsUI';

const TABS = [
  { id: 'overall', label: 'Overall', icon: <LayoutDashboard size={16} /> },
  { id: 'college', label: 'College Wise', icon: <School size={16} /> },
  { id: 'admission', label: 'Admission Type Wise', icon: <FileText size={16} /> },
  { id: 'gender', label: 'Gender Wise', icon: <Users size={16} /> },
];

const Reports = ({ role }) => {
  const navigate = useNavigate();
  const isAdmin = role === 'admin';
  const apiBase = isAdmin ? '/api/admin/reports' : '/api/college/reports';
  
  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);

  const filteredTabs = useMemo(() => {
    if (role === 'college') {
      return TABS.filter(t => t.id !== 'college');
    }
    return TABS;
  }, [role]);

  // --- States ---
  const [activeTab, setActiveTab] = useState(filteredTabs[0].id);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [charts, setCharts] = useState({ gender: [], hostel: [], district: [], college: [], monthlyTrend: [] });
  
  // Master Data
  const [colleges, setColleges] = useState([]);
  const [loadingColleges, setLoadingColleges] = useState(false);

  // Independent Tab States
  const [tabStates, setTabStates] = useState(
    filteredTabs.reduce((acc, tab) => ({
      ...acc,
      [tab.id]: {
        rows: [],
        total: 0,
        loading: false,
        page: 1,
        limit: 10,
        filters: { 
          dateFrom: '', 
          dateTo: '', 
          search: '', 
          submittedOnly: false,
          collegeCode: '',
          appType: '',
          gender: ''
        }
      }
    }), {})
  );

  const tabStatesRef = useRef(tabStates);
  useEffect(() => {
    tabStatesRef.current = tabStates;
  }, [tabStates]);

  // --- Fetching Master Data ---
  useEffect(() => {
    const fetchColleges = async () => {
      setLoadingColleges(true);
      try {
        const res = await axios.get('/api/master/colleges', { withCredentials: true });
        if (res.data.success) {
          const formatted = res.data.colleges.map(c => ({
            value: String(c.ins_code),
            label: `${c.ins_name} (${c.ins_code})`
          }));
          setColleges(formatted);
        }
      } catch (e) {
        console.error('Failed to fetch colleges', e);
      } finally {
        setLoadingColleges(false);
      }
    };
    fetchColleges();
  }, []);

  // --- Fetching Dashboard Charts (Static) ---
  const fetchDashboardCharts = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const res = await axios.get(`${apiBase}/unified`, { withCredentials: true });
      if (res.data.success) {
        setCharts(res.data.charts);
      }
    } catch (e) {
      console.error('Failed to load dashboard charts', e);
      toast.error('Failed to load dashboard visuals');
    } finally {
      setDashboardLoading(false);
    }
  }, [apiBase]);

  // --- Fetching Tab Data ---
  const fetchTabData = useCallback(async (tabId, bypassCache = false) => {
    const currentState = tabStatesRef.current[tabId];
    if (currentState.loading && !bypassCache) return;

    setTabStates(prev => ({ ...prev, [tabId]: { ...prev[tabId], loading: true } }));

    try {
      const params = new URLSearchParams();
      params.append('type', tabId);
      params.append('page', currentState.page);
      params.append('limit', currentState.limit);
      
      const { dateFrom, dateTo, search, submittedOnly, collegeCode, appType, gender } = currentState.filters;
      
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      if (search) params.append('search', search);
      if (submittedOnly) params.append('submittedOnly', 'true');
      
      // Tab specific logic
      if (tabId === 'college' && collegeCode) params.append('college', collegeCode);
      if (tabId === 'admission' && appType) params.append('appType', appType);
      if (tabId === 'gender' && gender) params.append('gender', gender);

      const res = await axios.get(`${apiBase}/unified?${params.toString()}`, { withCredentials: true });
      if (res.data.success) {
        setTabStates(prev => ({
          ...prev,
          [tabId]: {
            ...prev[tabId],
            rows: res.data.tableData.rows,
            total: res.data.tableData.total,
            loading: false
          }
        }));
      }
    } catch (e) {
      console.error(`Failed to load data for tab ${tabId}`, e);
      toast.error(`Failed to load ${tabId} report`);
      setTabStates(prev => ({ ...prev, [tabId]: { ...prev[tabId], loading: false } }));
    }
  }, [apiBase]);

  useEffect(() => {
    fetchDashboardCharts();
  }, [fetchDashboardCharts]);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchTabData(activeTab, true);
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [activeTab, tabStates[activeTab].page, tabStates[activeTab].limit, tabStates[activeTab].filters.search]);

  const handleTabChange = (id) => setActiveTab(id);

  const handleFilterChange = (tabId, key, value) => {
    setTabStates(prev => ({
      ...prev,
      [tabId]: {
        ...prev[tabId],
        filters: { ...prev[tabId].filters, [key]: value }
      }
    }));
  };

  const handleSearch = (tabId) => {
    setTabStates(prev => ({ ...prev, [tabId]: { ...prev[tabId], page: 1, loading: true } }));
    fetchTabData(tabId, true);
  };

  const handleReset = (tabId) => {
    setTabStates(prev => ({
      ...prev,
      [tabId]: {
        ...prev[tabId],
        page: 1,
        filters: { 
          dateFrom: '', 
          dateTo: '', 
          search: '', 
          submittedOnly: false,
          collegeCode: '',
          appType: '',
          gender: ''
        },
        loading: true
      }
    }));
    setTimeout(() => fetchTabData(tabId, true), 0);
  };

  const handlePageChange = (tabId, newPage) => {
    setTabStates(prev => ({
      ...prev,
      [tabId]: { ...prev[tabId], page: newPage }
    }));
  };

  const handlePageSizeChange = (tabId, newSize) => {
    setTabStates(prev => ({
      ...prev,
      [tabId]: { ...prev[tabId], limit: newSize, page: 1 }
    }));
  };

  // --- Helper for College Mapping ---
  const mapCollegeCodesToNames = useCallback((codesStr) => {
    if (!codesStr || codesStr === '—') return 'Not Available';
    const codes = String(codesStr).split(',').map(c => c.trim());
    return codes.map(code => {
      const col = colleges.find(c => c.value === code);
      const name = col ? col.label.split(' (')[0] : '';
      return col ? `${code} - ${name}` : code;
    }).join(', ');
  }, [colleges]);

  // --- COMPLEX EXPORT LOGIC ---
  const handleExportExcel = async (tabId) => {
    const loadingToast = toast.loading(`Preparing ${tabId} Excel report...`);
    try {
      const filters = tabStates[tabId].filters;
      const tabLabel = TABS.find(t => t.id === tabId).label;
      
      // Fetch all records for export
      const params = new URLSearchParams();
      params.append('type', tabId);
      params.append('page', 1);
      params.append('limit', 100000); // High limit for export
      
      const { dateFrom, dateTo, search, submittedOnly, collegeCode, appType, gender } = filters;
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      if (search) params.append('search', search);
      if (submittedOnly) params.append('submittedOnly', 'true');
      if (tabId === 'college' && collegeCode) params.append('college', collegeCode);
      if (tabId === 'admission' && appType) params.append('appType', appType);
      if (tabId === 'gender' && gender) params.append('gender', gender);

      const res = await axios.get(`${apiBase}/unified?${params.toString()}`, { withCredentials: true });
      const allData = res.data.success ? res.data.tableData.rows : [];

      if (!allData.length) {
        toast.update(loadingToast, { render: 'No data to export', type: 'info', isLoading: false, autoClose: 3000 });
        return;
      }

      // 1. Prepare Metadata/Headers
      const metaRows = [
        ['Directorate of Technical Education'],
        [`${tabLabel} Report`],
        []
      ];

      const formatDateDisplay = (dateStr) => {
        if (!dateStr) return '';
        const [y, m, d] = dateStr.split('-');
        return `${d}-${m}-${y}`;
      };

      if (filters.dateFrom) metaRows.push([`From Date : ${formatDateDisplay(filters.dateFrom)}`]);
      if (filters.dateTo) metaRows.push([`To Date : ${formatDateDisplay(filters.dateTo)}`]);
      
      if (role === 'college') {
        metaRows.push([`College : (${user.id}) ${user.name}`]);
      } else if (tabId === 'college' && filters.collegeCode) {
        const col = colleges.find(c => c.value === filters.collegeCode);
        metaRows.push([`College : ${col ? col.label : filters.collegeCode}`]);
      }
      if (tabId === 'admission' && filters.appType) metaRows.push([`Admission Type : ${filters.appType}`]);
      if (tabId === 'gender' && filters.gender) metaRows.push([`Gender : ${filters.gender}`]);

      metaRows.push([`Total Applications : ${res.data.tableData.total}`]);
      metaRows.push([]);
      metaRows.push([`Exported On: ${formatDateTime(new Date())}`]);
      metaRows.push([]);

      // 2. Prepare Table Data
      const excelRows = allData.map((row, idx) => {
        const fullRow = {
          'S.No': idx + 1,
          'Application No': row.applicationNo === '—' ? 'Not Available' : row.applicationNo,
          'Admission Type': row.appType,
          'Student Name': row.studentName,
          'Gender': row.gender,
          'Mobile Number': row.mobile,
          'District': row.district,
          'Selected College': mapCollegeCodesToNames(row.collegeSelected),
          'Payment Details': row.paymentDetails,
          'Application Date': row.createdAt,
          'Status': row.status
        };
        if (tabId === 'college') delete fullRow['Selected College'];
        if (tabId === 'admission') delete fullRow['Admission Type'];
        if (tabId === 'gender') delete fullRow['Gender'];
        return fullRow;
      });

      const ws = XLSX.utils.json_to_sheet(excelRows, { origin: metaRows.length });
      XLSX.utils.sheet_add_aoa(ws, metaRows, { origin: 'A1' });
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Report');
      XLSX.writeFile(wb, `dote-${tabId}-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.update(loadingToast, { render: 'Excel exported successfully', type: 'success', isLoading: false, autoClose: 3000 });
    } catch (e) {
      console.error(e);
      toast.update(loadingToast, { render: 'Export failed', type: 'error', isLoading: false, autoClose: 3000 });
    }
  };

  const handleExportPDF = async (tabId) => {
    const loadingToast = toast.loading(`Preparing ${tabId} PDF report...`);
    try {
      const filters = tabStates[tabId].filters;
      const tabLabel = TABS.find(t => t.id === tabId).label;
      
      // Fetch all records for export
      const params = new URLSearchParams();
      params.append('type', tabId);
      params.append('page', 1);
      params.append('limit', 100000);
      
      const { dateFrom, dateTo, search, submittedOnly, collegeCode, appType, gender } = filters;
      if (dateFrom) params.append('dateFrom', dateFrom);
      if (dateTo) params.append('dateTo', dateTo);
      if (search) params.append('search', search);
      if (submittedOnly) params.append('submittedOnly', 'true');
      if (tabId === 'college' && collegeCode) params.append('college', collegeCode);
      if (tabId === 'admission' && appType) params.append('appType', appType);
      if (tabId === 'gender' && gender) params.append('gender', gender);

      const res = await axios.get(`${apiBase}/unified?${params.toString()}`, { withCredentials: true });
      const allData = res.data.success ? res.data.tableData.rows : [];

      if (!allData.length) {
        toast.update(loadingToast, { render: 'No data to export', type: 'info', isLoading: false, autoClose: 3000 });
        return;
      }

      const doc = new jsPDF('landscape');
      doc.addImage(govtLogo, 'PNG', 15, 10, 20, 20);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('Directorate of Technical Education', 40, 18);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text(`${tabLabel} Report`, 40, 26);

      doc.setFontSize(9);
      let currentY = 40;
      const addFilterLine = (label, val) => {
        if (val) {
          doc.text(`${label}: ${val}`, 15, currentY);
          currentY += 5;
        }
      };

      const formatDateDisplay = (dateStr) => {
        if (!dateStr) return '';
        const [y, m, d] = dateStr.split('-');
        return `${d}-${m}-${y}`;
      };

      addFilterLine('From Date', formatDateDisplay(filters.dateFrom));
      addFilterLine('To Date', formatDateDisplay(filters.dateTo));
      
      if (role === 'college') {
        addFilterLine('College', `(${user.id}) ${user.name}`);
      } else if (tabId === 'college' && filters.collegeCode) {
        const col = colleges.find(c => c.value === filters.collegeCode);
        addFilterLine('College', col ? col.label : filters.collegeCode);
      }
      if (tabId === 'admission' && filters.appType) addFilterLine('Admission Type', filters.appType);
      if (tabId === 'gender' && filters.gender) addFilterLine('Gender', filters.gender);

      addFilterLine('Total Application', res.data.tableData.total);
      addFilterLine('Exported On', formatDateTime(new Date()));

      const tableColumns = [
        { header: 'S.No', dataKey: 'sno' },
        { header: 'Application No', dataKey: 'appNo' },
        { header: 'Admission Type', dataKey: 'admType' },
        { header: 'Student Name', dataKey: 'name' },
        { header: 'Gender', dataKey: 'gender' },
        { header: 'Mobile Number', dataKey: 'mobile' },
        { header: 'District', dataKey: 'district' },
        { header: 'Selected College', dataKey: 'college' },
        { header: 'Payment Details', dataKey: 'payment' },
        { header: 'Application Date', dataKey: 'date' },
        { header: 'Status', dataKey: 'status' }
      ].filter(col => {
        if (tabId === 'college' && col.dataKey === 'college') return false;
        if (tabId === 'admission' && col.dataKey === 'admType') return false;
        if (tabId === 'gender' && col.dataKey === 'gender') return false;
        return true;
      });

      const tableRows = allData.map((row, idx) => ({
        sno: idx + 1,
        appNo: row.applicationNo === '—' ? 'Not Available' : row.applicationNo,
        admType: row.appType,
        name: row.studentName,
        gender: row.gender,
        mobile: row.mobile,
        district: row.district,
        college: mapCollegeCodesToNames(row.collegeSelected),
        payment: row.paymentDetails,
        date: row.createdAt,
        status: row.status === '—' ? 'Draft' : row.status
      }));

      autoTable(doc, {
        startY: currentY + 5,
        columns: tableColumns,
        body: tableRows,
        theme: 'grid',
        styles: { 
          fontSize: 7, 
          cellPadding: 2, 
          lineColor: [0, 0, 0], 
          lineWidth: 0.1, 
          textColor: [0, 0, 0], 
          font: 'helvetica',
          valign: 'middle'
        },
        headStyles: { 
          fillColor: [240, 240, 240], 
          textColor: [0, 0, 0], 
          fontStyle: 'bold', 
          lineWidth: 0.2,
          halign: 'center'
        },
        columnStyles: { 
          sno: { cellWidth: 8, halign: 'center' },
          appNo: { cellWidth: 28 },
          admType: { cellWidth: 25 },
          name: { cellWidth: 35 },
          gender: { cellWidth: 15 },
          mobile: { cellWidth: 22 },
          district: { cellWidth: 25 },
          college: { cellWidth: 50 },
          payment: { cellWidth: 25 },
          date: { cellWidth: 20 },
          status: { cellWidth: 20 }
        },
        margin: { top: 15, left: 10, right: 10, bottom: 15 },
        didDrawPage: (data) => {
          const str = 'Page ' + doc.internal.getNumberOfPages();
          doc.setFontSize(8);
          doc.text(str, data.settings.margin.left, doc.internal.pageSize.height - 10);
        }
      });

      doc.save(`dote-${tabId}-report-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.update(loadingToast, { render: 'PDF exported successfully', type: 'success', isLoading: false, autoClose: 3000 });
    } catch (e) {
      console.error(e);
      toast.update(loadingToast, { render: 'Export failed', type: 'error', isLoading: false, autoClose: 3000 });
    }
  };

  const columns = useMemo(() => [
    {
      header: "S.No",
      accessor: "id",
      width: "60px",
      render: (_, __, i, ___, page, limit) => (
        <span className="text-slate-400 font-mono text-xs">
          {((page - 1) * limit) + i + 1}.
        </span>
      )
    },
    {
      header: "Application No",
      accessor: "applicationNo",
      width: "160px",
      render: (val) => {
        const displayVal = (val === '—' || !val) ? 'Not Available' : val;
        return (
          <span className="font-black text-blue-600 text-xs tracking-tight">
            {displayVal}
          </span>
        );
      }
    },
    {
      header: "Student Name",
      accessor: "studentName",
      width: "180px",
      render: (val) => <span className="font-bold text-slate-800 text-xs">{val || '—'}</span>
    },
    {
      header: "Gender",
      accessor: "gender",
      width: "100px",
      render: (val) => <span className="text-xs font-medium text-slate-600">{val || '—'}</span>
    },
    {
      header: "Mobile Number",
      accessor: "mobile",
      width: "120px",
      render: (val) => <span className="text-xs font-mono text-slate-500">{val || '—'}</span>
    },
    {
      header: "District",
      accessor: "district",
      width: "140px",
      render: (val) => <span className="text-xs font-medium text-slate-600">{val || '—'}</span>
    },
    {
      header: "Selected College",
      accessor: "collegeSelected",
      width: "280px",
      render: (val) => (
        <div className="flex items-start gap-2 py-1">
          <School size={12} className="text-blue-400 mt-0.5 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-700 leading-tight line-clamp-2">
            {mapCollegeCodesToNames(val)}
          </span>
        </div>
      )
    },
    {
      header: "Admission Type",
      accessor: "appType",
      width: "140px",
      render: (val) => <span className="text-xs font-medium text-slate-600">{val || '—'}</span>
    },
    {
      header: "Applied Date",
      accessor: "createdAt",
      width: "120px",
      render: (val) => <span className="text-xs text-slate-500">{val || '—'}</span>
    },
    {
      header: "Payment Details",
      accessor: "paymentDetails",
      width: "150px",
      render: (val) => {
        const isPaid = String(val).startsWith('Paid');
        return (
          <span className={`text-[10px] font-black uppercase ${isPaid ? 'text-emerald-600' : 'text-rose-500'}`}>
            {val}
          </span>
        );
      }
    },
    {
      header: "Status",
      accessor: "status",
      width: "120px",
      render: (val) => {
        const displayVal = (val === '—' || !val) ? 'Draft' : val;
        const s = String(displayVal).toLowerCase();
        const isSuccess = s === 'submitted' || s === 'paid' || s === 'success';
        return (
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${isSuccess ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
            {displayVal}
          </span>
        );
      }
    }
  ], []);

  return (
    <MainLayout role={role}>
      <div className="space-y-8 animate-in fade-in duration-700 pb-20">
        
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Admission Analytics</h1>
            <p className="text-slate-500 text-sm font-medium">
              Overall static dashboard visualizations. These charts remain fixed for reference.
            </p>
          </div>
          <div className="flex items-center gap-3">
             <button
              onClick={fetchDashboardCharts}
              className="group p-2.5 rounded-2xl bg-white border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-100 transition-all shadow-sm"
              title="Refresh Analytics"
            >
              <RefreshCw size={20} className={dashboardLoading ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-6">
          <ChartCard className="xl:col-span-4" icon={<Users className="text-blue-500" />} title="Gender Distribution">
            <ReportChartBlock reportType="gender" rows={charts.gender} loading={dashboardLoading} summaryOnly={true} hideCard={true} />
          </ChartCard>
          
          {isAdmin && (
            <ChartCard className="xl:col-span-4" icon={<School className="text-emerald-500" />} title="Top Colleges">
              <ReportChartBlock reportType="college" rows={charts.college} loading={dashboardLoading} summaryOnly={true} hideCard={true} />
            </ChartCard>
          )}

          <ChartCard className="xl:col-span-4" icon={<MapPin className="text-rose-500" />} title="Top Districts">
            <ReportChartBlock reportType="district" rows={charts.district} loading={dashboardLoading} summaryOnly={true} hideCard={true} />
          </ChartCard>

          <ChartCard className="xl:col-span-4" icon={<Home className="text-amber-500" />} title="Hostel Preference">
            <ReportChartBlock reportType="hostel" rows={charts.hostel} loading={dashboardLoading} summaryOnly={true} hideCard={true} />
          </ChartCard>

          <ChartCard className="xl:col-span-8" icon={<Clock className="text-purple-500" />} title="Monthly Trend">
            <ReportChartBlock reportType="date" rows={charts.monthlyTrend} loading={dashboardLoading} summaryOnly={true} hideCard={true} type="line" />
          </ChartCard>
        </div>

        <div className="space-y-6 pt-4">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-4">
              <div className="w-1.5 h-8 bg-blue-600 rounded-full"></div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Reporting Tables</h2>
            </div>

            <ReportTabs 
              tabs={filteredTabs} 
              activeTab={activeTab} 
              onChange={handleTabChange} 
            />
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <ReportFilters 
                title={`${filteredTabs.find(t => t.id === activeTab).label} Report`}
                type={activeTab}
                filters={tabStates[activeTab].filters}
                masterData={{ colleges, loadingColleges }}
                onFilterChange={(key, val) => handleFilterChange(activeTab, key, val)}
                onSearch={() => handleSearch(activeTab)}
                onReset={() => handleReset(activeTab)}
                onExport={() => handleExportExcel(activeTab)}
                onExportPDF={() => handleExportPDF(activeTab)}
              />

              <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden min-h-[400px] flex flex-col">
                <DataTable
                  serverSide={true}
                  rowKey="id"
                  columns={columns}
                  data={tabStates[activeTab].rows}
                  totalCount={tabStates[activeTab].total}
                  currentPage={tabStates[activeTab].page}
                  pageSize={tabStates[activeTab].limit}
                  onPageChange={(p) => handlePageChange(activeTab, p)}
                  onPageSizeChange={(s) => handlePageSizeChange(activeTab, s)}
                  onSearchChange={(q) => {
                    handleFilterChange(activeTab, 'search', q);
                    // No need to call handleSearch directly as filter change + page/limit change will trigger the effect
                    // But we want to trigger it immediately for search
                    setTabStates(prev => ({ 
                      ...prev, 
                      [activeTab]: { 
                        ...prev[activeTab], 
                        page: 1, 
                        filters: { ...prev[activeTab].filters, search: q } 
                      } 
                    }));
                  }}
                  isLoading={tabStates[activeTab].loading}
                  showToolbar={true}
                  showSelection={false}
                  stickyColumnCount={2}
                  className="border-none shadow-none flex-1"
                  emptyMessage={`No ${activeTab} data found`}
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MainLayout>
  );
};

// --- Helper Components ---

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

export default Reports;
