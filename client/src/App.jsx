import React from 'react';
import { BrowserRouter as Router } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import AppRoutes from './routes/AppRoutes';

import govtLogo from './assets/govt_logo.png';

function App() {
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 relative overflow-hidden font-inter">
      {/* Background decoration */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/20 blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-600/20 blur-[120px]"></div>
      </div>
      
      <div className="max-w-lg w-full bg-white/10 backdrop-blur-2xl border border-white/20 rounded-[2rem] shadow-2xl p-10 text-center space-y-8 relative z-10">
        <div className="bg-white/90 p-4 rounded-2xl inline-block shadow-lg">
          <img src={govtLogo} alt="Govt Logo" className="w-20 h-auto" />
        </div>
        
        <div className="space-y-4">
          <h1 className="text-3xl font-black text-white tracking-tight uppercase">Under Maintenance</h1>
          <p className="text-slate-300 font-medium leading-relaxed">
            The Directorate of Technical Education Admission Portal is temporarily offline for critical system upgrades and maintenance.
          </p>
        </div>

        <div className="inline-flex items-center gap-3 px-6 py-3 bg-blue-500/20 border border-blue-500/30 rounded-full text-blue-200 text-sm font-bold tracking-widest uppercase">
          <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
          Operations Suspended
        </div>
        
        <div className="pt-8 border-t border-white/10">
          <p className="text-sm font-bold text-slate-400 tracking-wider">
            © 2026 DIRECTORATE OF TECHNICAL EDUCATION
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
