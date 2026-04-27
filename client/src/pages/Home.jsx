import React from 'react';
import Navbar from '../components/home/Navbar';
import HeroSection from '../components/home/HeroSection';
import HowItWorks from '../components/home/HowItWorks';

const Home = () => {
  return (
    <div className="min-h-screen bg-white font-sans selection:bg-blue-100 selection:text-blue-900">
      <Navbar />
      <main className="pt-20">
        <HeroSection />
        <HowItWorks />
        <footer className="py-8 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-400 font-medium tracking-widest uppercase">
            System Status: <span className="text-emerald-500">Online</span> | Auto-deploy: <span className="text-blue-500">Active</span> v2.0.1
          </p>
        </footer>
      </main>
    </div>
  );
};

export default Home;