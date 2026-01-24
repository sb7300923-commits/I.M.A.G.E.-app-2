
import React from 'react';
import { User } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  user?: User | null;
  onLogout?: () => void;
  onBack?: () => void;
  title?: string;
}

const Layout: React.FC<LayoutProps> = ({ children, user, onLogout, onBack, title = "I.M.A.G.E." }) => {
  return (
    <div className="min-h-screen bg-[#FCF9F2] flex flex-col items-center p-4 md:p-8 selection:bg-[#F4EBD0] selection:text-[#9A7B4F]">
      {/* Persistent Navigation Icon */}
      {onBack && (
        <button 
          onClick={onBack}
          className="fixed top-8 left-8 z-[100] group p-4 rounded-3xl bg-white/90 backdrop-blur-xl border-2 border-[#F4EBD0] shadow-xl hover:border-[#C5A059] hover:shadow-[0_10px_30px_-10px_rgba(197,160,89,0.3)] transition-all duration-700 outline-none"
          aria-label="Return to previous sanctuary"
        >
          <svg 
            className="w-6 h-6 text-[#C5A059] group-hover:-translate-x-1.5 transition-transform duration-500 ease-out" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <div className="absolute left-full ml-4 top-1/2 -translate-y-1/2 bg-[#4A4031] text-white text-[10px] font-bold uppercase tracking-[0.4em] px-4 py-2 rounded-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-500 translate-x-[-10px] group-hover:translate-x-0 shadow-lg whitespace-nowrap">
            Step Back
          </div>
        </button>
      )}

      <header className="w-full max-w-6xl flex justify-between items-center mb-16 border-b border-[#F4EBD0] pb-10 relative">
        <div className="flex flex-col group">
          <h1 className="text-5xl font-serif font-bold gold-text-gradient tracking-tight">{title}</h1>
          <p className="text-[10px] text-[#C5A059] uppercase tracking-[0.4em] mt-2 font-bold group-hover:tracking-[0.5em] transition-all duration-1000">Identity • Money • Access • Gifts • Emotions</p>
        </div>
        
        {user && (
          <div className="flex items-center gap-10">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-[#4A4031] font-serif italic">{user.firstName} {user.lastName}</p>
              <p className="text-[9px] text-[#C5A059] font-bold uppercase tracking-widest mt-0.5">{user.email}</p>
            </div>
            <button 
              onClick={onLogout}
              className="px-8 py-3 text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.3em] border-2 border-[#C5A059]/30 rounded-full transition-all hover:bg-[#C5A059] hover:text-white hover:border-[#C5A059] shadow-sm active:scale-95"
            >
              Log Out
            </button>
          </div>
        )}
      </header>

      <main className="w-full max-w-6xl flex-grow animate-fade-in relative">
        {children}
      </main>

      <footer className="mt-24 text-[#C5A059] text-[10px] uppercase tracking-[0.5em] opacity-40 text-center w-full max-w-3xl border-t border-[#F4EBD0] pt-12 pb-8">
        "The Integrity of the Whole is found in the Honesty of the Self"
      </footer>
    </div>
  );
};

export default Layout;
