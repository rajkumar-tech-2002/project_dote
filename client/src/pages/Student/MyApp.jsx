import { useState, useEffect } from 'react';
import MainLayout from '../../components/layout/MainLayout';
import ApplicationReport from '../../components/ApplicationReport';
import { FileText, CheckCircle, Download, Clock, MapPin, Phone, Mail, User } from 'lucide-react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { downloadOfficialPDF } from '../../utils/pdfDownload';

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
  } catch (e) {
    return dateStr;
  }
};

const resolveDocUrl = (path) => {
  if (!path) return "";
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) return path;
  const cleanPath = path.replace(/^\/+/, '').replace(/^uploads\//, '');
  return `/uploads/${cleanPath}`;
};

const MyApp = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [colleges, setColleges] = useState([]);
  const [uploading, setUploading] = useState(null); // Tracks which doc is uploading
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    setLoading(true);
    // Fetch user data
    axios.get('/api/student/me', {
      withCredentials: true,
      validateStatus: (status) => status === 200 || status === 404,
    })
      .then(res => { if (res.status === 200 && res.data.success) setData(res.data); })
      .catch(() => {})
      .finally(() => {
         // Also fetch colleges
          axios.get('/api/master/colleges')
            .then(res => { 
              if (res.data && Array.isArray(res.data.colleges)) {
                setColleges(res.data.colleges); 
              } else if (Array.isArray(res.data)) {
                setColleges(res.data); 
              }
            })
           .catch(() => {})
           .finally(() => setLoading(false));
      });
  }, []);

  const s = data?.student;
  const m = data?.marks;

  if (loading) return <MainLayout role="student"><div className="flex items-center justify-center h-64 text-slate-400">Loading application...</div></MainLayout>;

  if (!s) return <MainLayout role="student"><div className="flex items-center justify-center h-64 text-slate-500">No application data found.</div></MainLayout>;

  // Original overview mode
  // Dynamic qualification type detection
  const getQualType = () => {
    if (!m) return 'SSLC';
    if (m.iti === 'Yes' || m.iti === 'yes') return 'ITI';
    if (m.hsc === 'Yes' || m.hsc === 'yes') return 'HSC';
    return 'SSLC';
  };

  const qualType = getQualType();
  const prefix = qualType.toLowerCase();

  const subjects = m ? [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({
    name: m[`${prefix}_subject${i}`],
    obtained: m[`${prefix}_subject${i}_obtained_mark`],
    max: m[`${prefix}_subject${i}_max_mark`]
  })).filter(sub => sub.name && (sub.obtained !== null && sub.obtained !== undefined && sub.obtained !== '')) : [];

  const percentage = m ? m[`${prefix}_percentage`] : null;
  const cutoff = m ? m[`${prefix}_cutoff`] : null;

  const pct = Math.round(((data?.completedSteps || 0) / 9) * 100);

  const handleFileUpdate = async (docType, file) => {
    if (!file) return;
    
    // Simple validation
    const allowed = ['image/jpeg', 'image/jpg', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      toast.error('Invalid file type. Only JPG and PDF are allowed.');
      return;
    }
    
    if (file.size < 145000) {
      toast.error('File too small. Minimum 150 KB required.');
      return;
    }

    setUploading(docType);
    setError(null);
    setSuccess(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(`/api/student/upload?docType=${docType}`, formData, {
        withCredentials: true,
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data.success) {
        toast.success(`${docType.toUpperCase()} updated successfully!`);
        // Refresh data
        const refreshRes = await axios.get('/api/student/me', { withCredentials: true });
        if (refreshRes.data.success) setData(refreshRes.data);
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to upload document.');
    } finally {
      setUploading(null);
    }
  };

  return (
    <MainLayout role="student">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Application Overview</h1>
            <p className="text-slate-500">View your submitted details and current status</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => downloadOfficialPDF(s?.application_no)} className="flex items-center gap-2 px-5 sm:px-8 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 text-sm sm:text-base">
              <Download size={18} />
              <span className="hidden sm:inline">Download Official Application PDF</span>
              <span className="sm:hidden">Download PDF</span>
            </button>
          </div>
        </div>

        <div className="bg-red-50 border border-red-100 p-4 sm:p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 text-red-600 rounded-xl">
              <Clock size={20} />
            </div>
            <div>
              <p className="text-red-600 font-bold text-sm sm:text-base">Application photo and documents are available for re-upload or edit</p>
              <p className="text-red-400 text-xs sm:text-sm font-medium">You can update your submitted documents if needed.</p>
            </div>
          </div>
          <button 
            onClick={() => document.getElementById('documents-section')?.scrollIntoView({ behavior: 'smooth' })}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-white border border-red-200 text-red-600 rounded-xl font-bold hover:bg-red-50 transition-all shadow-sm"
          >
            Go to Documents Section
            <Download size={16} className="rotate-180" />
          </button>
        </div>

        <div className="bg-linear-to-r from-blue-600 to-indigo-600 rounded-3xl p-1 text-white shadow-xl">
          <div className="bg-[#1e1e1e]/20 backdrop-blur-sm rounded-[22px] p-4 sm:p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-8">
            <div className="flex items-center gap-3 sm:gap-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/20 rounded-full flex items-center justify-center text-2xl sm:text-3xl font-bold shrink-0">{pct}%</div>
              <div>
                <h2 className="text-lg sm:text-2xl font-bold">{s.application_no ? 'Application Submitted' : 'Application In Progress'}</h2>
                <p className="text-blue-100 italic text-sm">{s.application_no ? `Application No: ${s.application_no}` : 'Complete all steps and submit'}</p>
              </div>
            </div>
            <div className="w-full md:w-auto flex items-center gap-3 bg-white/10 px-4 sm:px-6 py-3 sm:py-4 rounded-2xl border border-white/10">
              <CheckCircle size={32} className="text-emerald-400" />
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-blue-200">Current Phase</p>
                <p className="text-xl font-bold">{s.application_no ? 'Under Review' : 'Form Filling'}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <Section title="Personal Information" icon={<User size={20} />}>
              <div className="grid md:grid-cols-2 gap-y-4 gap-x-8">
                <DetailItem label="Full Name" value={s.student_name} />
                <DetailItem label="Date of Birth" value={formatDate(s.dob)} />
                <DetailItem label="Gender" value={s.gender} />
                <DetailItem label="Aadhaar" value={s.aadhar ? `XXXX-XXXX-${String(s.aadhar).slice(-4)}` : '—'} />
                <DetailItem label="Community" value={s.community} />
                <DetailItem label="Religion" value={s.religion} />
                <DetailItem label="Caste" value={s.caste} />
                <DetailItem label="Father's Name" value={s.father_name} />
                <DetailItem label="Mother's Name" value={s.mother_name} />
                <DetailItem label="Annual Income" value={s.parent_annual_income ? `₹${Number(s.parent_annual_income).toLocaleString('en-IN')}` : '—'} />
              </div>
            </Section>

            {subjects.length > 0 && (
              <Section title={`Academic Performance (${qualType})`} icon={<FileText size={20} />}>
                <div className="bg-slate-50 rounded-2xl overflow-x-auto border border-slate-100">
                  <table className="w-full text-left min-w-[320px]">
                    <thead className="bg-slate-100/50">
                      <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <th className="px-6 py-3">Subject</th>
                        <th className="px-6 py-3">Obtained</th>
                        <th className="px-6 py-3">Max</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subjects.map((sub, i) => (
                        <tr key={i} className="text-sm">
                          <td className="px-6 py-4 font-bold text-slate-700">{sub.name}</td>
                          <td className="px-6 py-4 font-bold text-blue-600">{sub.obtained || '—'}</td>
                          <td className="px-6 py-4">{sub.max || '—'}</td>
                        </tr>
                      ))}
                      {percentage && (
                        <tr className="text-sm bg-blue-50">
                          <td className="px-6 py-4 font-bold text-slate-800">Overall</td>
                          <td className="px-6 py-4 font-bold text-blue-700">{percentage}%</td>
                          <td className="px-6 py-4 font-bold text-slate-500">Cutoff: {cutoff || '—'}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

          </div>

          <div className="space-y-8">
            <Section title="Contact Info" icon={<Phone size={20} />}>
              <div className="space-y-4">
                <div className="flex items-center gap-4"><Mail className="text-blue-500" size={18} /><span className="text-sm text-slate-600">{s.email || '—'}</span></div>
                <div className="flex items-center gap-4"><Phone className="text-emerald-500" size={18} /><span className="text-sm text-slate-600">{s.mobile || '—'}</span></div>
                <div className="flex items-start gap-4"><MapPin className="text-rose-500 shrink-0 mt-0.5" size={18} /><span className="text-sm text-slate-600">{s.communication_address || '—'}</span></div>
              </div>
            </Section>

            <Section title="Special Category" icon={<Clock size={20} />}>
              <div className="space-y-2">
                <Badge label="Differently Abled" active={s.differently_abled === 'yes'} />
                <Badge label="Ex-Serviceman's Ward" active={s.ex_servicemen === 'yes'} />
                <Badge label="Sports Person" active={s.eminent_sports === 'yes'} />
                <Badge label="Govt School Student" active={s.school_type === 'govt'} />
              </div>
            </Section>

            {s.college_choices && (
              <Section title="College Preferences" icon={<FileText size={20} />}>
                <div className="space-y-2">
                  {(JSON.parse(s.college_choices) || []).filter(Boolean).map((code, i) => {
                    const col = colleges.find(c => String(c.ins_code) === String(code));
                    return (
                      <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                        <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                        <span className="font-semibold text-slate-700">
                          {code} - {col?.ins_name || 'N/A'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Section>
            )}
          </div>
        </div>
        
        <div id="documents-section">
          <Section title="Documents" icon={<FileText size={20} />}>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <DocStatus label="Photo" path={s.photo} onUpload={(file) => handleFileUpdate('photo', file)} isUploading={uploading === 'photo'} />
              <DocStatus label="Transfer Cert" path={s.transfer_certificate} onUpload={(file) => handleFileUpdate('tc', file)} isUploading={uploading === 'tc'} />
              <DocStatus label="Marksheet" path={s.marksheet_certificate} onUpload={(file) => handleFileUpdate('marksheet', file)} isUploading={uploading === 'marksheet'} />
              <DocStatus label="Community Cert" path={s.community_certificate} onUpload={(file) => handleFileUpdate('community', file)} isUploading={uploading === 'community'} />
              {(s.experience_certificate || s.experinece_certificate || (m && m.iti === 'Yes')) && (
                <DocStatus label="Experience Cert" path={s.experience_certificate || s.experinece_certificate} onUpload={(file) => handleFileUpdate('experience', file)} isUploading={uploading === 'experience'} />
              )}
            </div>
          </Section>
        </div>
      </div>
    </MainLayout>
  );
};

const Section = ({ title, icon, children }) => (
  <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
    <div className="flex items-center gap-3 mb-6">
      <div className="p-2 bg-slate-50 text-slate-400 rounded-lg">{icon}</div>
      <h3 className="font-bold text-slate-900">{title}</h3>
    </div>
    {children}
  </div>
);

const DetailItem = ({ label, value }) => (
  <div>
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
    <p className="font-semibold text-slate-800">{value || '—'}</p>
  </div>
);

const Badge = ({ label, active }) => (
  <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ${active ? 'bg-blue-50 text-blue-700' : 'bg-slate-50 text-slate-400'}`}>
    <div className={`w-2 h-2 rounded-full ${active ? 'bg-blue-500' : 'bg-slate-300'}`} />
    {label}
  </div>
);

const DocStatus = ({ label, path, onUpload, isUploading }) => {
  const id = `upload-${label.replace(/\s+/g, '-').toLowerCase()}`;
  const isImage = path && (path.toLowerCase().endsWith('.jpg') || path.toLowerCase().endsWith('.jpeg') || path.toLowerCase().endsWith('.png'));

  return (
    <div className={`group flex flex-col h-full rounded-3xl border transition-all duration-300 overflow-hidden ${path ? 'bg-white border-emerald-100 shadow-sm' : 'bg-slate-50 border-slate-100 border-dashed'}`}>
      {/* Preview Area */}
      <div className="relative aspect-[4/3] bg-slate-100 flex items-center justify-center overflow-hidden">
        {path ? (
          isImage ? (
            <img src={resolveDocUrl(path)} alt={label} className="w-full h-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <FileText size={48} />
              <span className="text-[10px] font-bold uppercase tracking-widest">PDF Document</span>
            </div>
          )
        ) : (
          <div className="flex flex-col items-center gap-2 text-slate-300">
            <FileText size={48} className="opacity-20" />
            <span className="text-[10px] font-bold uppercase tracking-widest italic">No Upload</span>
          </div>
        )}
        
        {path && (
          <div className="absolute top-3 right-3 flex gap-2">
            <a href={resolveDocUrl(path)} target="_blank" rel="noopener noreferrer" className="p-2 bg-white/90 backdrop-blur-sm text-slate-700 rounded-xl hover:bg-white transition-all shadow-md">
              <Download size={16} />
            </a>
          </div>
        )}
        
        {isUploading && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin" />
            <span className="text-xs font-bold text-blue-600">Uploading...</span>
          </div>
        )}
      </div>

      {/* Info & Action Area */}
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">{label}</h4>
            <div className="flex items-center gap-1.5 mt-1">
              <div className={`w-1.5 h-1.5 rounded-full ${path ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              <span className={`text-[10px] font-bold uppercase tracking-tight ${path ? 'text-emerald-600' : 'text-slate-400'}`}>
                {path ? 'Successfully Uploaded' : 'Action Required'}
              </span>
            </div>
          </div>
        </div>

        <label htmlFor={id} className={`cursor-pointer w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${isUploading ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white shadow-sm'}`}>
          {path ? 'Update Document' : 'Upload Document'}
          <input 
            type="file" 
            id={id} 
            className="hidden" 
            accept=".jpg,.jpeg,.pdf"
            onChange={(e) => onUpload(e.target.files[0])}
            disabled={isUploading}
          />
        </label>
      </div>
    </div>
  );
};

export default MyApp;
