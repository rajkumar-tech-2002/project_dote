import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import heroBg from '../../assets/hero_bg.png';
import { Link2 } from 'lucide-react';

const HeroSection = () => {
  const navigate = useNavigate();

  const highlights = [
    { label: "Diploma Programs", value: "Merit-based admission to 400+ Government and Aided Polytechnic Colleges." },
    { label: "Admission Mode", value: "Centralized Online Counseling System for transparent seat allocation." },
    { label: "State-wide Reach", value: "Access to technical education across all districts of Tamil Nadu." },
  ];

  return (
    <section className="relative bg-white pt-10 pb-14 md:pt-16 md:pb-20 overflow-hidden border-b border-slate-100">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 right-0 w-1/2 h-full bg-slate-50/50 skew-x-[-12deg] translate-x-1/4 -z-0 hidden lg:block" />

      <div className="max-w-7xl mx-auto px-6 md:px-8 relative z-10">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">

          {/* Left: Content Area */}
          <div className="space-y-8">
            {/* Payment Query Marquee */}
            <div className="w-full overflow-hidden">
              <marquee
                className="text-lg md:text-xl font-black text-black"
                direction="left"
                scrollamount="6"
                onMouseEnter={(e) => e.target.stop()}
                onMouseLeave={(e) => e.target.start()}
              >
                FOR PAYMENT RELATED QUERIES PLEASE CONTACT 7418312307
              </marquee>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="inline-flex items-center gap-3 bg-blue-50 border border-blue-100 px-4 py-1.5 rounded-full shadow-sm">
                <span className="flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-2 w-2 rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                </span>
                <span className="text-[11px] font-black text-blue-800 uppercase tracking-[0.15em]">
                  Admissions 2026-27 • Live Now
                </span>
              </div>

              <button
                onClick={() => navigate('/quick-links')}
                className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 px-4 py-1.5 rounded-full shadow-sm hover:bg-amber-100 transition-colors group"
              >
                <Link2 size={14} className="text-amber-600 group-hover:rotate-12 transition-transform" />
                <span className="text-[11px] font-black text-amber-800 uppercase tracking-[0.15em]">
                  TNPA Quick Links
                </span>
              </button>
            </div>

            <div className="space-y-4">
              <h2 className="text-3xl sm:text-4xl lg:text-6xl font-black text-slate-900 leading-[1.1] tracking-tight">
                Directorate of <br />
                <span className="text-blue-600">Technical Education</span>
              </h2>
              <p className="text-lg md:text-xl text-slate-500 font-medium max-w-xl leading-relaxed">
                Official admission portal for Government Polytechnics for the Academic Year 2026–2027
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4 pt-4">
              <button
                onClick={() => navigate("/student-register")}
                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold px-8 py-4 rounded-xl shadow-xl shadow-blue-500/20 transition-all active:scale-95 text-sm uppercase tracking-widest"
              >
                Start Application
              </button>
              <button
                onClick={() => navigate("/login")}
                className="w-full sm:w-auto bg-white hover:bg-slate-50 text-slate-900 font-bold px-8 py-4 rounded-xl border border-slate-200 shadow-sm transition-all active:scale-95 text-sm uppercase tracking-widest"
              >
                Candidate Login
              </button>
            </div>
          </div>

          {/* Right: Featured Card */}
          <div className="relative">
            <div className="relative z-10 bg-white rounded-[32px] p-2 shadow-[0_20px_50px_rgba(0,0,0,0.08)] border border-slate-100">
              <div className="overflow-hidden rounded-[24px]">
                <img
                  src={heroBg}
                  alt="Campus"
                  className="w-full h-auto object-contain hover:scale-105 transition-transform duration-700 block"
                />
              </div>
            </div>

            {/* Background floating element */}
            <div className="absolute -bottom-6 -left-6 w-32 h-32 bg-blue-600/5 rounded-full blur-3xl" />
            <div className="absolute -top-6 -right-6 w-32 h-32 bg-blue-600/5 rounded-full blur-3xl" />
          </div>

        </div>
      </div>
    </section>
  );
};

export default HeroSection;


