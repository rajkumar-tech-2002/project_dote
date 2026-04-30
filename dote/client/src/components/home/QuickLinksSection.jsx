import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, ChevronRight, Zap } from 'lucide-react';

const QuickLinksSection = () => {
  const navigate = useNavigate();
  const previewLinks = [
    { name: "Regular Admission", desc: "Guidelines for Regular Diploma Admissions", file: "Instructions to Candidates - Regular.pdf" },
    { name: "Lateral Entry", desc: "Direct 2nd year admission instructions", file: "Instructions to Candidates Lateral Enty.pdf" },
    { name: "Part-time Courses", desc: "Details for part-time diploma programs", file: "Instructions to Candidates - Part_time.pdf" },
    { name: "Special Reservation", desc: "Instructions for special category candidates", file: "Instruc to Candidate - Spcl Reservaction.pdf" },
  ];

  return (
    <section className="py-20 bg-slate-50/50">
      <div className="max-w-7xl mx-auto px-6 md:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider">
              <Zap size={14} fill="currentColor" />
              Resources
            </div>
            <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
              TNPA <span className="text-blue-600">Quick Links</span>
            </h2>
            <p className="text-slate-500 font-medium max-w-2xl">
              Access important guidelines, seat details, and admission instructions directly.
            </p>
          </div>
          <button 
            onClick={() => navigate('/quick-links')}
            className="group inline-flex items-center gap-2 text-blue-600 font-bold hover:text-blue-700 transition-colors"
          >
            View all documents
            <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {previewLinks.map((link, index) => (
            <div 
              key={index}
              onClick={() => navigate('/quick-links')}
              className="group bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer"
            >
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 mb-6 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                <FileText size={24} />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2 group-hover:text-blue-600 transition-colors">{link.name}</h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed mb-4">{link.desc}</p>
              <div className="flex items-center gap-2 text-blue-600 font-bold text-xs uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity">
                View PDF
                <ChevronRight size={14} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default QuickLinksSection;
