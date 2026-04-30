import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Upload, Trash2, FileText, Search, Loader2, Plus, X, Eye, Download, Printer } from 'lucide-react';
import MainLayout from '../../components/layout/MainLayout';

const ManageQuickLinks = () => {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [selectedPreview, setSelectedPreview] = useState(null);

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const UPLOADS_BASE_URL = API_BASE_URL.replace('/api', '/uploads/tnpa-quick-links');

  const fetchLinks = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/master/quick-links`, { withCredentials: true });
      if (response.data.success) {
        setLinks(response.data.links);
      }
    } catch (err) {
      toast.error('Failed to fetch document list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinks();
  }, []);

  const handleFileChange = async (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Only PDF files are allowed');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/admin/quick-links/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true
      });
      if (response.data.success) {
        toast.success('Document uploaded successfully');
        fetchLinks();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (filename) => {
    if (!window.confirm(`Are you sure you want to delete "${filename}"?`)) return;

    try {
      const response = await axios.delete(`${API_BASE_URL}/admin/quick-links/${filename}`, { withCredentials: true });
      if (response.data.success) {
        toast.success('Document deleted successfully');
        fetchLinks();
      }
    } catch (err) {
      toast.error('Failed to delete document');
    }
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const filteredLinks = links.filter(link => 
    link.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <MainLayout role="admin">
      <div className="space-y-8 animate-in fade-in duration-500">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Manage Quick Links</h1>
            <p className="text-slate-500 font-medium mt-1">Upload and manage official PDF documents for the homepage.</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          
          {/* Upload Section */}
          <div className="lg:col-span-1">
            <div className={`relative bg-white rounded-3xl border-2 border-dashed transition-all p-8 flex flex-col items-center justify-center text-center min-h-[350px] ${
              dragActive ? 'border-blue-500 bg-blue-50/50 scale-[1.02]' : 'border-slate-200 hover:border-slate-300'
            }`}>
              <input 
                type="file" 
                id="file-upload" 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                accept=".pdf"
                onChange={(e) => handleFileChange(e.target.files[0])}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                disabled={uploading}
              />
              
              <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-6 group-hover:scale-110 transition-transform">
                {uploading ? <Loader2 size={32} className="animate-spin" /> : <Upload size={32} />}
              </div>
              
              <h3 className="text-xl font-bold text-slate-900 mb-2">
                {uploading ? 'Uploading Document...' : 'Upload New PDF'}
              </h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed max-w-[200px]">
                Drag and drop your PDF here, or click to browse files.
              </p>
              
              {!uploading && (
                <button className="mt-8 bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all shadow-lg shadow-blue-600/20 active:scale-95 flex items-center gap-2">
                  <Plus size={18} />
                  Choose File
                </button>
              )}
            </div>

            <div className="mt-6 p-6 bg-amber-50 rounded-2xl border border-amber-100">
              <h4 className="text-sm font-bold text-amber-800 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 bg-amber-500 rounded-full" />
                Important Note
              </h4>
              <p className="text-xs text-amber-700/80 leading-relaxed font-medium">
                The file name you upload will be displayed on the homepage (with spaces instead of underscores). Please name your files clearly before uploading.
              </p>
            </div>
          </div>

          {/* List Section */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col">
              
              {/* Search bar */}
              <div className="p-4 border-b border-slate-50 flex items-center justify-between gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input 
                    type="text" 
                    placeholder="Search current documents..." 
                    className="w-full pl-12 pr-4 py-2.5 bg-slate-50/50 border-none rounded-xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest px-2">
                  {filteredLinks.length} Files
                </div>
              </div>

              {/* Table/List */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50/50">
                    <tr>
                      <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Document Name</th>
                      <th className="px-6 py-4 text-left text-[10px] font-black text-slate-400 uppercase tracking-widest">Type</th>
                      <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {loading ? (
                      <tr>
                        <td colSpan="3" className="px-6 py-12 text-center">
                          <Loader2 size={32} className="animate-spin text-blue-500 mx-auto" />
                        </td>
                      </tr>
                    ) : filteredLinks.length === 0 ? (
                      <tr>
                        <td colSpan="3" className="px-6 py-12 text-center text-slate-400 font-medium">
                          No documents found.
                        </td>
                      </tr>
                    ) : (
                      filteredLinks.map((link, index) => (
                        <tr key={index} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-all">
                                <FileText size={18} />
                              </div>
                              <span className="font-bold text-slate-700 truncate max-w-[250px]">{link.name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-xs font-bold text-slate-400 uppercase">PDF</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button 
                                onClick={() => setSelectedPreview(link.file)}
                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                title="Preview"
                              >
                                <Eye size={18} />
                              </button>
                              <button 
                                onClick={() => handleDelete(link.file)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                title="Delete"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {selectedPreview && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-5xl h-[85vh] rounded-[32px] shadow-2xl flex flex-col overflow-hidden animate-zoom-in">
            {/* Modal Header */}
            <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight leading-none">{selectedPreview}</h3>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">Document Preview</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    const win = window.open(`${UPLOADS_BASE_URL}/${selectedPreview}`, '_blank');
                    win.print();
                  }}
                  className="p-2.5 hover:bg-slate-50 rounded-xl text-slate-500 transition-colors border border-slate-100"
                  title="Print"
                >
                  <Printer size={20} />
                </button>
                <a 
                  href={`${UPLOADS_BASE_URL}/${selectedPreview}`} 
                  download 
                  className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all shadow-lg shadow-blue-600/20 active:scale-95"
                  title="Download"
                >
                  <Download size={20} />
                </a>
                <div className="w-px h-6 bg-slate-200 mx-1" />
                <button 
                  onClick={() => setSelectedPreview(null)}
                  className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-900"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            {/* Modal Content */}
            <div className="flex-1 bg-slate-800 relative">
              <iframe 
                src={`${UPLOADS_BASE_URL}/${selectedPreview}#toolbar=0`} 
                className="w-full h-full border-none"
                title="Admin PDF Preview"
              />
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
};

export default ManageQuickLinks;
