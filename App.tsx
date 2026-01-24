
import React, { useState, useEffect } from 'react';
import { User, AppView } from './types';
import { StorageService } from './services/storage';
import Layout from './components/Layout';
import Auth from './components/Auth';
import MemberDashboard from './components/MemberDashboard';
import AdminPortal from './components/AdminPortal';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<AppView>(AppView.AUTH);
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState(false);
  const [attempts, setAttempts] = useState(0);

  // Background "Soul Check" for cohort assignment (Automatic Unlock)
  useEffect(() => {
    let interval: number;
    
    if (currentUser && !currentUser.cohortId) {
      interval = window.setInterval(() => {
        try {
          const freshUser = StorageService.getUserById(currentUser.userId);
          
          if (freshUser && freshUser.cohortId) {
            setCurrentUser(freshUser);
            StorageService.setCurrentUser(freshUser);
            
            if (currentView === AppView.WAITING_ROOM) {
              setCurrentView(AppView.MEMBER_DASHBOARD);
            }
          }
        } catch (e) {
          console.debug("Background sync paused: session inactive.");
        }
      }, 5000);
    }

    return () => clearInterval(interval);
  }, [currentUser, currentView]);

  useEffect(() => {
    const session = StorageService.getCurrentUser();
    if (session) {
      setCurrentUser(session);
      setCurrentView(AppView.ROLE_SELECTION);
      if (session.role === 'admin' && StorageService.isAdminUnlocked()) {
        setIsAdminAuthenticated(true);
      }
      setAttempts(StorageService.getAdminAttempts());
    }
    setIsInitializing(false);
  }, []);

  const handleAuthComplete = (user: User) => {
    setCurrentUser(user);
    StorageService.setCurrentUser(user);
    setCurrentView(AppView.ROLE_SELECTION);
  };

  const handleLogout = () => {
    StorageService.setCurrentUser(null);
    setCurrentUser(null);
    setCurrentView(AppView.AUTH);
    setIsAdminAuthenticated(false);
    setAdminKeyInput('');
    setAttempts(0);
  };

  const handleBack = () => {
    if (!currentUser) {
      setCurrentView(AppView.AUTH);
      return;
    }

    // Logic for Stewards
    if (currentUser.role === 'admin') {
      if (currentView === AppView.ADMIN_PORTAL || currentView === AppView.ADMIN_KEY_ENTRY) {
        setCurrentView(AppView.ROLE_SELECTION);
      } else if (currentView === AppView.ROLE_SELECTION) {
        setCurrentView(AppView.AUTH);
      } else {
        if (isAdminAuthenticated) {
          setCurrentView(AppView.ADMIN_PORTAL);
        } else {
          setCurrentView(AppView.ROLE_SELECTION);
        }
      }
      return;
    }

    // Logic for Members
    if (currentView === AppView.MEMBER_DASHBOARD || currentView === AppView.WAITING_ROOM) {
      setCurrentView(AppView.ROLE_SELECTION);
    } else if (currentView === AppView.ROLE_SELECTION) {
      setCurrentView(AppView.AUTH);
    } else {
      setCurrentView(AppView.ROLE_SELECTION);
    }
  };

  const handleEnterMemberPortal = () => {
    if (!currentUser) return;
    if (currentUser.cohortId) {
      setCurrentView(AppView.MEMBER_DASHBOARD);
    } else {
      setCurrentView(AppView.WAITING_ROOM);
    }
  };

  const handleEnterStewardPortal = () => {
    if (currentUser?.role !== 'admin') {
      setCurrentView(AppView.RESTRICTED);
      return;
    }
    if (isAdminAuthenticated) {
      setCurrentView(AppView.ADMIN_PORTAL);
    } else {
      setVerificationError(false);
      setAdminKeyInput('');
      setCurrentView(AppView.ADMIN_KEY_ENTRY);
    }
  };

  const handleAdminVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (attempts >= 5) return;

    setIsVerifying(true);
    setVerificationError(false);
    
    try {
      const trimmedInput = adminKeyInput.trim();
      const isMatch = trimmedInput === 'IMAGEADMIN_098';

      if (isMatch) {
        setIsAdminAuthenticated(true);
        StorageService.setAdminUnlocked(true);
        setCurrentView(AppView.ADMIN_PORTAL);
      } else {
        const newAttempts = StorageService.incrementAdminAttempts();
        setAttempts(newAttempts);
        setVerificationError(true);
        setAdminKeyInput('');
      }
    } catch (err) {
      setVerificationError(true);
    } finally {
      setIsVerifying(false);
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#FCF9F2] flex items-center justify-center">
        <div className="w-24 h-24 gold-gradient rounded-full animate-ping opacity-10"></div>
      </div>
    );
  }

  const renderContent = () => {
    switch (currentView) {
      case AppView.AUTH:
        return <Auth onAuthComplete={handleAuthComplete} />;
      
      case AppView.ROLE_SELECTION:
        return (
          <div className="flex flex-col items-center justify-center py-24 gap-12 animate-fade-in">
            <div className="text-center space-y-8 mb-10">
              <h2 className="text-7xl font-serif gold-text-gradient italic font-bold tracking-tight">The Crossroads</h2>
              <p className="text-[#C5A059] uppercase tracking-[0.6em] text-[11px] font-bold max-w-lg mx-auto leading-relaxed">
                Step into your role within the sanctuary community
              </p>
            </div>
            <div className="flex flex-col md:flex-row gap-16 w-full max-w-6xl px-10 items-center justify-center">
              <button 
                onClick={handleEnterMemberPortal}
                className="flex-1 group bg-white p-16 rounded-[4rem] border-2 border-[#F4EBD0] shadow-2xl hover:shadow-[0_40px_90px_-20px_rgba(197,160,89,0.35)] hover:scale-[1.03] transition-all duration-700 text-center relative overflow-hidden max-w-lg"
              >
                <div className="w-28 h-28 bg-[#FCF9F2] rounded-[2.5rem] flex items-center justify-center mx-auto mb-12 group-hover:gold-gradient group-hover:text-white transition-all duration-700 shadow-inner border border-[#F4EBD0] group-hover:border-transparent group-hover:ring-[12px] group-hover:ring-[#F4EBD0]/50">
                  <svg className="w-14 h-14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                </div>
                <h3 className="text-4xl font-serif text-[#4A4031] mb-4 font-bold">The Member</h3>
                <p className="text-[#C5A059] text-sm uppercase tracking-[0.2em] font-bold opacity-80 leading-relaxed">
                  Reflect, Track, and Grow<br/>on the Golden Path
                </p>
                <div className="mt-12 w-20 h-1.5 bg-[#F4EBD0] mx-auto group-hover:w-48 group-hover:bg-[#C5A059] transition-all duration-700 rounded-full"></div>
              </button>
              
              {currentUser?.role === 'admin' && (
                <button 
                  onClick={handleEnterStewardPortal}
                  className="flex-1 group bg-white p-16 rounded-[4rem] border-2 border-[#F4EBD0] shadow-2xl hover:shadow-[0_40px_90px_-20px_rgba(197,160,89,0.35)] hover:scale-[1.03] transition-all duration-700 text-center relative overflow-hidden max-w-lg"
                >
                  <div className="w-28 h-28 bg-[#FCF9F2] rounded-[2.5rem] flex items-center justify-center mx-auto mb-12 group-hover:gold-gradient group-hover:text-white transition-all duration-700 shadow-inner border border-[#F4EBD0] group-hover:border-transparent group-hover:ring-[12px] group-hover:ring-[#F4EBD0]/50">
                    <svg className="w-14 h-14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                  </div>
                  <h3 className="text-4xl font-serif text-[#4A4031] mb-4 font-bold">The Steward</h3>
                  <p className="text-[#C5A059] text-sm uppercase tracking-[0.2em] font-bold opacity-80 leading-relaxed">
                    Manage Registry, Cohorts,<br/>and the Sanctuary
                  </p>
                  <div className="mt-12 w-20 h-1.5 bg-[#F4EBD0] mx-auto group-hover:w-48 group-hover:bg-[#C5A059] transition-all duration-700 rounded-full"></div>
                </button>
              )}
            </div>
          </div>
        );

      case AppView.WAITING_ROOM:
        return (
          <div className="flex flex-col items-center justify-center py-40 text-center animate-fade-in">
            <div className="w-40 h-40 bg-white rounded-[3.5rem] border-4 border-[#F4EBD0] shadow-2xl flex items-center justify-center mb-16 animate-pulse">
               <svg className="w-20 h-20 text-[#C5A059]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
            <h2 className="text-6xl font-serif text-[#4A4031] mb-8 font-bold italic">The Waiting Room</h2>
            <p className="text-[#9A7B4F] text-2xl font-serif italic max-w-2xl mx-auto leading-relaxed mb-16">
              "Patience is the first practice of the Golden Path. A Steward will soon invite you into a sacred space for your journey."
            </p>
            <div className="flex items-center gap-6 px-12 py-6 bg-white rounded-full shadow-xl border-2 border-[#F4EBD0]">
               <div className="w-3 h-3 bg-[#C5A059] rounded-full animate-bounce"></div>
               <span className="text-xs font-bold text-[#C5A059] uppercase tracking-[0.4em]">Listening for Invitation...</span>
            </div>
          </div>
        );

      case AppView.MEMBER_DASHBOARD:
        return currentUser ? <MemberDashboard user={currentUser} /> : null;

      case AppView.ADMIN_KEY_ENTRY:
        return (
          <div className="flex flex-col items-center justify-center py-24 animate-fade-in">
            <div className="w-full max-w-lg bg-white p-16 rounded-[4rem] shadow-2xl border-2 border-[#F4EBD0]">
              <div className="text-center mb-12">
                <div className="w-24 h-24 bg-[#FCF9F2] rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner border border-[#F4EBD0]">
                   <svg className="w-12 h-12 text-[#C5A059]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <h2 className="text-4xl font-serif text-[#4A4031] font-bold italic mb-3">Steward Verification</h2>
                <p className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.4em]">Accessing the Inner Circle</p>
              </div>

              <form onSubmit={handleAdminVerify} className="space-y-10">
                <div>
                  <label className="block text-[11px] font-bold text-[#C5A059] uppercase tracking-[0.3em] mb-4 pl-1">Inner Sanctum Key</label>
                  <input 
                    type="password" 
                    value={adminKeyInput}
                    onChange={(e) => setAdminKeyInput(e.target.value)}
                    className={`w-full px-8 py-5 border-2 rounded-3xl transition-all focus:ring-8 outline-none font-serif tracking-[0.6em] text-center text-2xl ${verificationError ? 'border-red-300 focus:ring-red-100 bg-red-50' : 'border-[#F4EBD0] focus:border-[#C5A059] focus:ring-[#F4EBD0]/50 bg-[#FCF9F2]'}`}
                    placeholder="••••••••"
                    disabled={isVerifying || attempts >= 5}
                    required
                  />
                  {verificationError && attempts < 5 && (
                    <p className="text-red-500 text-[10px] font-bold uppercase tracking-[0.3em] mt-5 text-center animate-bounce">
                      Unrecognized key. {5 - attempts} attempts remaining.
                    </p>
                  )}
                </div>
                <button 
                  type="submit"
                  disabled={isVerifying || attempts >= 5 || !adminKeyInput}
                  className="w-full py-6 gold-gradient text-white rounded-[2.5rem] shadow-2xl hover:scale-[1.02] transition-all font-bold uppercase tracking-[0.4em] text-xs disabled:opacity-50"
                >
                  {isVerifying ? 'Authenticating...' : 'Confirm Identity'}
                </button>
              </form>
            </div>
          </div>
        );

      case AppView.ADMIN_PORTAL:
        return isAdminAuthenticated ? <AdminPortal /> : null;

      case AppView.RESTRICTED:
        return (
          <div className="flex flex-col items-center justify-center py-40 text-center animate-fade-in">
             <div className="w-28 h-28 bg-red-50 rounded-[2.5rem] border-2 border-red-100 flex items-center justify-center mb-10 shadow-lg">
                <svg className="w-14 h-14 text-red-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
             </div>
             <h2 className="text-5xl font-serif text-[#4A4031] mb-6 font-bold italic">Path Restricted</h2>
             <p className="text-[#9A7B4F] text-2xl font-serif italic max-w-xl mx-auto mb-12">
               "This space is reserved for the Stewards of the Sanctuary."
             </p>
             <button 
                onClick={() => setCurrentView(AppView.ROLE_SELECTION)}
                className="px-14 py-5 border-2 border-[#C5A059] text-[#C5A059] rounded-full font-bold uppercase tracking-[0.4em] text-xs hover:bg-[#C5A059] hover:text-white transition-all shadow-md active:scale-95"
             >
               Return to the Crossroads
             </button>
          </div>
        );

      default:
        return <Auth onAuthComplete={handleAuthComplete} />;
    }
  };

  return (
    <Layout 
      user={currentUser} 
      onLogout={handleLogout}
      onBack={currentView !== AppView.AUTH ? handleBack : undefined}
    >
      {renderContent()}
    </Layout>
  );
};

export default App;
