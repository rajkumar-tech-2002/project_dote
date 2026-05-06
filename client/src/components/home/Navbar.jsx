import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import govtLogo from '../../assets/govt_logo.png';

const Navbar = () => {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
      if (mobileMenuOpen) setMobileMenuOpen(false);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [mobileMenuOpen]);

  const go = (path) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <nav className={`fixed top-0 z-50 w-full transition-all duration-500 ${
      scrolled
        ? 'py-3 bg-white/70 backdrop-blur-xl border-b border-white/20 shadow-[0_8px_32px_rgba(0,0,0,0.04)]'
        : 'py-4 bg-white border-b border-slate-100'
    }`}>
      <div className="max-w-7xl mx-auto px-4 md:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group cursor-pointer transition-all active:scale-95">
          <img
            src={govtLogo}
            alt="TN Emblem"
            className={`transition-all duration-500 ${scrolled ? 'h-9' : 'h-11'} w-auto group-hover:scale-105`}
          />
          <span className={`font-bold transition-all duration-500 text-slate-900 tracking-tight leading-none hidden sm:block ${
            scrolled ? 'text-sm md:text-lg' : 'text-sm md:text-xl'
          }`}>
            Directorate of Technical Education
          </span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-4">
          <button
            onClick={() => go('/quick-links')}
            className="text-[13px] font-bold text-slate-600 hover:text-blue-700 transition-colors uppercase tracking-widest px-2 py-2"
          >
            TNPA Quick Links
          </button>
          <button
            onClick={() => go('/login')}
            className="text-[13px] font-bold text-slate-600 hover:text-blue-700 transition-colors uppercase tracking-widest px-2 py-2"
          >
            Login
          </button>
          <button
            onClick={() => go('/student-register')}
            className={`bg-blue-600 text-white text-[12px] font-bold uppercase tracking-widest rounded-xl transition-all active:scale-95 shadow-lg ${
              scrolled
                ? 'px-5 py-2 shadow-blue-500/20 hover:bg-blue-700'
                : 'px-6 py-2.5 shadow-blue-100 hover:bg-blue-700'
            }`}
          >
            Online Application
          </button>
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-100 shadow-lg px-4 py-3 space-y-1">
          <button
            onClick={() => go('/quick-links')}
            className="w-full text-left text-sm font-bold text-slate-600 hover:text-blue-700 hover:bg-slate-50 transition-colors uppercase tracking-widest px-4 py-3 rounded-xl"
          >
            TNPA Quick Links
          </button>
          <button
            onClick={() => go('/login')}
            className="w-full text-left text-sm font-bold text-slate-600 hover:text-blue-700 hover:bg-slate-50 transition-colors uppercase tracking-widest px-4 py-3 rounded-xl"
          >
            Login
          </button>
          <button
            onClick={() => go('/student-register')}
            className="w-full text-center bg-blue-600 text-white text-sm font-bold uppercase tracking-widest px-6 py-3 rounded-xl hover:bg-blue-700 transition-all shadow-md shadow-blue-200 mt-1"
          >
            Online Application
          </button>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
