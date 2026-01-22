
import React from 'react';
import { User } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  user?: User | null;
  onLogout?: () => void;
  title?: string;
}

const Layout: React.FC<LayoutProps> = ({ children, user, onLogout, title = "I.M.A.G.E." }) => {
  return (
    <div className="min-h-screen bg-[#FCF9F2] flex flex-col items-center p-4 md:p-8">
      <header className="w-full max-w-5xl flex justify-between items-center mb-12 border-b border-[#F4EBD0] pb-6">
        <div className="flex flex-col">
          <h1 className="text-4xl font-serif font-bold gold-text-gradient tracking-widest">{title}</h1>
          <p className="text-[10px] text-[#C5A059] uppercase tracking-[0.2em] mt-1">Intentional Movement & Authentic Growth Evaluation</p>
        </div>
        {user && (
          <div className="flex items-center gap-6">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-[#4A4031]">{user.firstName} {user.lastName}</p>
              <p className="text-xs text-[#C5A059]">{user.email}</p>
            </div>
            <button 
              onClick={onLogout}
              className="px-6 py-2 text-xs font-bold text-[#C5A059] uppercase tracking-widest border border-[#C5A059] rounded-full transition-all hover:bg-[#C5A059] hover:text-white"
            >
              Sign Out
            </button>
          </div>
        )}
      </header>

      <main className="w-full max-w-5xl flex-grow animate-fade-in">
        {children}
      </main>

      <footer className="mt-16 text-[#C5A059] text-[10px] uppercase tracking-[0.3em] opacity-50 text-center w-full max-w-2xl border-t border-[#F4EBD0] pt-8">
        "Commitment to the Golden Path of Growth"
      </footer>
    </div>
  );
};

export default Layout;
