import React, { useMemo, useState, useEffect } from 'react';
import axios from 'axios';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import MainLayout from '../../components/layout/MainLayout';
import { FileText, Clock, Download, ArrowUpRight, MapPin, User2 } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area } from 'recharts';
import { Link } from 'react-router-dom';
import DataTable from '../../components/DataTable';
import { getStatusColumn } from '../../utils/tableHelpers';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

const CollegeDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await axios.get('/api/college/dashboard/stats', { withCredentials: true });
        if (response.data.success) {
          setData(response.data);
        }
      } catch (err) {
        console.error('Error fetching college stats:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const stats = data?.stats || {};
  const timelineData = data?.timelineData || [];
  const genderData = data?.genderBreakdown || [];
  const districtData = data?.districtBreakdown || [];
  const recentApps = data?.recentApplications || [];

  const statCards = useMemo(
    () => [
      {
        label: 'Successful Applications',
        value: Number(stats.totalApplications || 0),
        icon: <FileText size={20} />,
        tone: 'blue',
        description: 'Total completed and submitted applications'
      }
    ],
    [stats]
  );

  const recentColumns = [
    {
      header: "Student",
      accessor: "student_name",
      render: (value) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
            <User2 size={14} />
          </div>
          <span className="text-sm font-semibold text-slate-800">{value || 'Anonymous'}</span>
        </div>
      )
    },
    {
      header: "Application No",
      accessor: "application_no",
      render: (value, row) => <span className="text-sm text-blue-700 font-semibold">{value || `APP-${row.id}`}</span>
    },
    {
      header: "Submitted",
      accessor: "created_at",
      render: (value) => <span className="text-sm text-slate-600">{formatDateTime(value)}</span>
    },
    getStatusColumn("application_status")
  ];

  if (loading) {
    return (
      <MainLayout role="college">
        <div className="flex flex-col items-center justify-center h-[70vh] gap-4">
          <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin shadow-lg shadow-blue-50" />
          <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-[11px]">Loading college dashboard...</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout role="college">
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">College Dashboard</h1>
            <p className="text-slate-500 text-sm mt-1">
              Live data for the logged-in college account (applications, trends, demographics, districts).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/college/applications"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
            >
              <FileText size={16} />
              Applications
            </Link>
            <Link
              to="/college/reports"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-slate-700 text-sm font-semibold border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <Download size={16} />
              Reports
            </Link>
          </div>
        </div>

        {/* --- Stats Row --- */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {statCards.map((item) => (
            <StatCard key={item.label} label={item.label} value={item.value} icon={item.icon} tone={item.tone} description={item.description} />
          ))}
          
          {/* Quick Stats/Info Box */}
          <div className="md:col-span-2 from-slate-900 to-slate-800 rounded-[2rem] p-6 text-white flex items-center justify-between shadow-xl shadow-slate-200">
            <div>
              <h3 className="text-lg font-bold">Dashboard Intelligence</h3>
              <p className="text-slate-400 text-xs mt-1 max-w-md">Track real-time application metrics and geographical distribution for your institution.</p>
            </div>
            <div className="flex -space-x-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="w-10 h-10 rounded-full border-2 border-slate-200 bg-slate-200 flex items-center justify-center">
                  <User2 size={16} className="text-slate-400" />
                </div>
              ))}
              <div className="w-10 h-10 rounded-full border-2 border-slate-800 bg-blue-600 flex items-center justify-center text-[10px] font-black">
                +{stats.totalApplications > 3 ? stats.totalApplications - 3 : 0}
              </div>
            </div>
          </div>
        </div>

        {/* --- Main Grid --- */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Trend Chart */}
          <div className="xl:col-span-8 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight">Application Momentum</h2>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Daily trend over 30 days</p>
              </div>
              <div className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-[10px] font-black">LIVE UPDATE</div>
            </div>
            <div className="h-80 w-full">
              {timelineData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timelineData}>
                    <defs>
                      <linearGradient id="appTrend" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }}
                      tickFormatter={formatDate}
                      dy={10}
                    />
                    <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }} dx={-10} />
                    <RechartsTooltip
                      contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', padding: '12px' }}
                      labelFormatter={formatDate}
                    />
                    <Area type="monotone" dataKey="count" stroke="#2563eb" strokeWidth={3} fill="url(#appTrend)" animationDuration={1500} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm italic">Gathering momentum data...</div>
              )}
            </div>
          </div>

          {/* Gender Dist */}
          <div className="xl:col-span-4 bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50">
            <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight mb-8">Demographics</h2>
            <div className="h-64 w-full relative">
              {genderData.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genderData}
                        dataKey="count"
                        nameKey="gender"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={8}
                      >
                        {genderData.map((_, index) => (
                          <Cell key={`gender-cell-${index}`} fill={COLORS[index % COLORS.length]} cornerRadius={10} />
                        ))}
                      </Pie>
                      <RechartsTooltip contentStyle={{ borderRadius: '1rem', border: 'none' }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total</p>
                    <p className="text-2xl font-black text-slate-900">{stats.totalApplications}</p>
                  </div>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">No data yet.</div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {genderData.map((item, idx) => (
                <div key={`${item.gender}-${idx}`} className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{item.gender}</span>
                  </div>
                  <span className="text-lg font-black text-slate-900">{item.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* District Bar Chart */}
          <div className="xl:col-span-12 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight">Geographical Reach</h2>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Origin distribution by district</p>
              </div>
              <div className="w-10 h-10 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600">
                <MapPin size={20} />
              </div>
            </div>
            <div className="h-72 w-full">
              {districtData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={districtData} margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} />
                    <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} />
                    <RechartsTooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }} cursor={{fill: '#f8fafc'}} />
                    <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} barSize={40} animationDuration={1000} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-sm">Waiting for geographical data...</div>
              )}
            </div>
          </div>

          {/* Recent Apps Table */}
          <div className="xl:col-span-12 bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
            <div className="p-8 pb-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-900">Recent Applications</h2>
                <p className="text-sm text-slate-400 font-medium mt-1">Quick view of the latest submissions</p>
              </div>
              <Link to="/college/applications" className="group flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-200 text-white text-xs font-black tracking-widest hover:bg-blue-600 transition-all shadow-lg shadow-slate-200">
                VIEW ALL 
                <ArrowUpRight size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </Link>
            </div>
            
            <div className="px-4 pb-4">
              <DataTable
                rowKey="id"
                data={recentApps.slice(0, 5)}
                columns={recentColumns}
                showToolbar={false}
                showPagination={false}
                showSelection={false}
                emptyMessage="No recent applications found."
                className="border-none shadow-none"
              />
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

const toneClassMap = {
  blue: {
    wrap: 'bg-blue-50 text-blue-700',
    border: 'border-blue-100',
  },
  green: {
    wrap: 'bg-emerald-50 text-emerald-700',
    border: 'border-emerald-100',
  },
  amber: {
    wrap: 'bg-amber-50 text-amber-700',
    border: 'border-amber-100',
  },
  red: {
    wrap: 'bg-rose-50 text-rose-700',
    border: 'border-rose-100',
  },
};

const StatCard = ({ icon, label, value, tone, description }) => {
  const toneClasses = toneClassMap[tone] || toneClassMap.blue;
  return (
    <div className={`bg-white rounded-[2rem] border border-slate-100 p-6 shadow-xl shadow-slate-100/50 flex flex-col justify-between transition-all hover:shadow-2xl hover:shadow-blue-100/20 group`}>
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 duration-500 ${toneClasses.wrap}`}>{icon}</div>
        <div className="px-2.5 py-1 rounded-lg bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">Active</div>
      </div>
      <div>
        <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em]">{label}</p>
        <p className="text-4xl font-black text-slate-900 mt-1 tracking-tight">{Number(value || 0).toLocaleString()}</p>
        {description && <p className="text-[10px] text-slate-400 mt-3 font-medium">{description}</p>}
      </div>
    </div>
  );
};

export default CollegeDashboard;
