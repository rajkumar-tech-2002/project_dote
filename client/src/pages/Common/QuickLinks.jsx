import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Download, Eye, FileText, Printer, Search, ArrowLeft, ExternalLink, Home } from 'lucide-react';
import Navbar from '../../components/home/Navbar';

const QuickLinks = () => {
  const navigate = useNavigate();
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const UPLOADS_BASE_URL = API_BASE_URL.replace('/api', '/uploads/tnpa-quick-links');

  useEffect(() => {
    const fetchLinks = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/master/quick-links`, { withCredentials: true });
        if (response.data.success) {
          setLinks(response.data.links);
        }
      } catch (err) {
        console.error('Error fetching quick links:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchLinks();
  }, []);

  const filteredLinks = links.filter(link => 
    link.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex flex-col">
      <Navbar />
      
      <main className="flex-1 pt-24 pb-8 px-4 md:px-8 max-w-screen-2xl mx-auto w-full flex flex-col">
        {/* Page Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <button 
              onClick={() => navigate('/')}
              className="group inline-flex items-center gap-2 text-slate-500 hover:text-blue-600 font-bold text-sm transition-colors mb-2"
            >
              <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
              Back to Home
            </button>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
              TNPA <span className="text-blue-600">Quick Links</span>
            </h1>
            <p className="text-slate-500 font-medium">Access, preview, and download essential admission documents and guidelines.</p>
          </div>
          
          <div className="relative w-full md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search documents..." 
              className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl shadow-sm focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-[600px]">
          
          {/* Sidebar - Document List */}
          <div className="w-full lg:w-1/3 xl:w-1/4 flex flex-col gap-3 h-fit lg:max-h-[calc(100vh-250px)] lg:overflow-y-auto pr-2 custom-scrollbar">
            {filteredLinks.map((link, index) => (
              <button
                key={index}
                onClick={() => setSelectedPdf(link.file)}
                className={`w-full text-left p-4 rounded-2xl transition-all flex items-start gap-4 group ${
                  selectedPdf === link.file 
                    ? 'bg-blue-600 text-white shadow-xl shadow-blue-600/20 ring-4 ring-blue-600/10' 
                    : 'bg-white hover:bg-blue-50 text-slate-600 border border-white hover:border-blue-100 shadow-sm'
                }`}
              >
                <div className={`shrink-0 p-2.5 rounded-xl ${
                  selectedPdf === link.file ? 'bg-white/20' : 'bg-blue-50 text-blue-600'
                }`}>
                  <FileText size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="block text-[15px] font-bold leading-tight truncate">{link.name}</span>
                  <span className={`text-[11px] font-medium mt-1 block ${
                    selectedPdf === link.file ? 'text-blue-100' : 'text-slate-400'
                  }`}>PDF Document</span>
                </div>
              </button>
            ))}
            {filteredLinks.length === 0 && (
              <div className="bg-white p-8 rounded-2xl border border-slate-100 text-center space-y-2">
                <Search className="mx-auto text-slate-300" size={32} />
                <p className="text-slate-500 font-bold">No documents found</p>
                <button onClick={() => setSearchTerm('')} className="text-blue-600 text-sm font-bold">Clear search</button>
              </div>
            )}
          </div>

          {/* Viewer Area */}
          <div className="flex-1 bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden flex flex-col">
            {selectedPdf ? (
              <>
                <div className="px-8 py-5 border-b border-slate-50 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 shrink-0">
                      <FileText size={20} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-black text-slate-900 leading-none truncate">{selectedPdf}</h2>
                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Official Document</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => navigate('/')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 hover:bg-slate-50 rounded-xl text-slate-600 font-bold text-sm transition-colors border border-slate-100"
                    >
                      <Home size={18} />
                      <span className="hidden sm:inline">Home</span>
                    </button>
                    <button 
                      onClick={() => {
                        const win = window.open(`${UPLOADS_BASE_URL}/${selectedPdf}`, '_blank');
                        win.print();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 hover:bg-slate-50 rounded-xl text-slate-600 font-bold text-sm transition-colors border border-slate-100"
                    >
                      <Printer size={18} />
                      <span className="hidden sm:inline">Print</span>
                    </button>
                    <a 
                      href={`${UPLOADS_BASE_URL}/${selectedPdf}`} 
                      download 
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-blue-600/20 active:scale-95"
                    >
                      <Download size={18} />
                      <span className="hidden sm:inline">Download</span>
                    </a>
                  </div>
                </div>
                <div className="flex-1 bg-slate-800 relative">
                  <iframe 
                    src={`${UPLOADS_BASE_URL}/${selectedPdf}#toolbar=0`} 
                    className="w-full h-full border-none"
                    title="PDF Viewer"
                  />
                  {/* Floating external open button */}
                  <a 
                    href={`${UPLOADS_BASE_URL}/${selectedPdf}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute bottom-6 right-6 p-4 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white rounded-2xl transition-all border border-white/20"
                    title="Open in new tab"
                  >
                    <ExternalLink size={24} />
                  </a>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-slate-50/30">
                <div className="w-32 h-32 bg-white rounded-[40px] shadow-sm flex items-center justify-center mb-8 border border-slate-100 animate-pulse">
                  <Eye size={56} className="text-blue-100" />
                </div>
                <h3 className="text-2xl font-black text-slate-900 mb-3 tracking-tight">Select a document to preview</h3>
                <p className="max-w-md text-slate-500 font-medium leading-relaxed">
                  Choose any guideline or instruction manual from the list on the left to view it here. You can also download or print them for your reference.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default QuickLinks;
