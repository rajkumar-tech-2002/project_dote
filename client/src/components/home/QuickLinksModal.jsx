import React, { useState } from 'react';
import { X, Download, Eye, FileText, Printer, Search } from 'lucide-react';

const QuickLinksModal = ({ isOpen, onClose }) => {
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const links = [
    { name: "Certificate of Disabled", file: "Certificate of Disabled.pdf" },
    { name: "Certificate of Permanent Residence in Tamilnadu", file: "Certificate of Permanent Residence in Tamilnadu.pdf" },
    { name: "Certificate of Sandwich Courses", file: "Certificate of Sandwich Courses.pdf" },
    { name: "Certificates for Part time", file: "Certificates for Part time.pdf" },
    { name: "Ex-servicemen Certificate", file: "Ex_servicemen_certificate.pdf" },
    { name: "Government Polytechnic Hostel Facilities", file: "Government  Polytechnic  Hostel Facilities.pdf" },
    { name: "Government Polytechnic Colleges Branches list", file: "Government Polytechnic Colleges Branches list.pdf" },
    { name: "Instructions to Candidate - Spcl Reservation", file: "Instruc to Candidate - Spcl Reservaction.pdf" },
    { name: "Instructions to Candidates - Part-time", file: "Instructions to Candidates - Part_time.pdf" },
    { name: "Instructions to Candidates - Regular", file: "Instructions to Candidates - Regular.pdf" },
    { name: "Instructions to Candidates - Lateral Entry", file: "Instructions to Candidates Lateral Enty.pdf" },
    { name: "List of Government Polytechnic Colleges", file: "List of Government Polytechnic Collegs.pdf" },
    { name: "List of Women's Polytechnic Colleges", file: "List of Women's Polytechnic Colleges.pdf" },
    { name: "Norms for Selection - Sports Persons", file: "Norms for Selection - Sports Persons.pdf" }
  ];

  const filteredLinks = links.filter(link =>
    link.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white w-full max-w-5xl h-[92vh] sm:h-[85vh] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-zoom-in">

        {/* Header */}
        <div className="px-4 sm:px-8 py-4 sm:py-6 border-b border-slate-100 flex items-center justify-between bg-white relative shrink-0">
          <div>
            <h3 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">TNPA Quick Links</h3>
            <p className="text-slate-500 text-xs sm:text-sm font-medium mt-0.5">Access and download essential admission documents</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-900"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
          {/* Sidebar - List of Links */}
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-100 flex flex-col bg-slate-50/30 max-h-52 md:max-h-none">
            <div className="p-3 sm:p-4 shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Search documents..."
                  className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-3 custom-scrollbar">
              {filteredLinks.map((link, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedPdf(link.file)}
                  className={`w-full text-left p-3 rounded-xl mb-1 transition-all flex items-start gap-3 group ${
                    selectedPdf === link.file
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                      : 'hover:bg-white hover:shadow-md text-slate-600'
                  }`}
                >
                  <div className={`mt-0.5 shrink-0 p-1.5 rounded-lg ${
                    selectedPdf === link.file ? 'bg-white/20' : 'bg-slate-100 text-slate-400 group-hover:text-blue-500 group-hover:bg-blue-50'
                  }`}>
                    <FileText size={16} />
                  </div>
                  <span className="text-sm font-bold leading-snug">{link.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* PDF Viewer Content */}
          <div className="flex-1 bg-slate-100 relative flex flex-col min-h-0">
            {selectedPdf ? (
              <>
                <div className="bg-white px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between shrink-0">
                  <span className="text-sm font-bold text-slate-700 truncate mr-3">{selectedPdf}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`/TNPA QUIK LINKS/${selectedPdf}`}
                      download
                      className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-blue-600 transition-colors"
                      title="Download"
                    >
                      <Download size={18} />
                    </a>
                    <button
                      onClick={() => {
                        const win = window.open(`/TNPA QUIK LINKS/${selectedPdf}`, '_blank');
                        win.print();
                      }}
                      className="p-2 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-blue-600 transition-colors"
                      title="Print"
                    >
                      <Printer size={18} />
                    </button>
                  </div>
                </div>
                <iframe
                  src={`/TNPA QUIK LINKS/${selectedPdf}#toolbar=0`}
                  className="w-full flex-1 border-none"
                  title="PDF Viewer"
                />
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 p-6 text-center">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white rounded-3xl shadow-sm flex items-center justify-center mb-4 sm:mb-6">
                  <Eye size={32} className="text-blue-200" />
                </div>
                <h4 className="text-base sm:text-lg font-bold text-slate-900 mb-2">View Document</h4>
                <p className="max-w-xs text-sm font-medium">Select a document from the list above to preview, download, or print it.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuickLinksModal;
