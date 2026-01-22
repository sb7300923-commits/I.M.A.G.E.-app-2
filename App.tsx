
import React, { useState, useEffect } from 'react';
import { User, AppView } from './types';
import { StorageService } from './services/storage';
import { ADMIN_KEY_HASH } from './constants';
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

  // Helper to hash strings for secure comparison
  async function sha256(message: string) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
  }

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
      // Use exact string matching: NO transformation or sanitization
      const inputHash = await sha256(adminKeyInput);
      
      if (inputHash === ADMIN_KEY_HASH) {
        setIsAdminAuthenticated(true);
        StorageService.setAdminUnlocked(true);
        // Successful Unlock Confirmation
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
        <div className="w-20 h-20 gold-gradient rounded-full animate-ping opacity-10"></div>
      </div>
    );
  }

  const renderContent = () => {
    switch (currentView) {
      case AppView.AUTH:
        return <Auth onAuthComplete={handleAuthComplete} />;
      
      case AppView.ROLE_SELECTION:
        return (
          <div className="flex flex-col items-center justify-center py-20 gap-10 animate-fade-in">
            <div className="text-center space-y-6 mb-8">
              <h2 className="text-6xl font-serif gold-text-gradient italic font-bold tracking-tight">The Crossroads</h2>
              <p className="text-[#C5A059] uppercase tracking-[0.5em] text-[10px] font-bold max-w-sm mx-auto leading-relaxed">
                Step into your role within the I.M.A.G.E. community
              </p>
            </div>
            <div className="flex flex-col md:flex-row gap-12 w-full max-w-5xl px-6 items-center justify-center">
              <button 
                onClick={handleEnterMemberPortal}
                className="flex-1 group bg-white p-14 rounded-[3.5rem] border-2 border-[#F4EBD0] shadow-xl hover:shadow-[0_30px_70px_-15px_rgba(197,160,89,0.3)] hover:scale-[1.03] transition-all text-center relative overflow-hidden max-w-md"
              >
                <div className="w-24 h-24 bg-[#FCF9F2] rounded-[2rem] flex items-center justify-center mx-auto mb-10 group-hover:gold-gradient group-hover:text-white transition-all shadow-inner border border-[#F4EBD0] group-hover:border-transparent group-hover:ring-8 group-hover:ring-[#F4EBD0]">
                  <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                </div>
                <h3 className="text-3xl font-serif text-[#4A4031] mb-3 font-bold">The Member</h3>
                <p className="text-[#C5A059] text-xs uppercase tracking-widest font-bold opacity-80 leading-relaxed">
                  Reflect, Track, and Grow<br/>on the Golden Path
                </p>
                <div className="mt-10 w-16 h-1 bg-[#F4EBD0] mx-auto group-hover:w-32 group-hover:bg-[#C5A059] transition-all rounded-full"></div>
              </button>
              
              {currentUser?.role === 'admin' && (
                <button 
                  onClick={handleEnterStewardPortal}
                  className="flex-1 group bg-white p-14 rounded-[3.5rem] border-2 border-[#F4EBD0] shadow-xl hover:shadow-[0_30px_70px_-15px_rgba(197,160,89,0.3)] hover:scale-[1.03] transition-all text-center relative overflow-hidden max-w-md"
                >
                  <div className="w-24 h-24 bg-[#FCF9F2] rounded-[2rem] flex items-center justify-center mx-auto mb-10 group-hover:gold-gradient group-hover:text-white transition-all shadow-inner border border-[#F4EBD0] group-hover:border-transparent group-hover:ring-8 group-hover:ring-[#F4EBD0]">
                    <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                  </div>
                  <h3 className="text-3xl font-serif text-[#4A4031] mb-3 font-bold">The Steward</h3>
                  <p className="text-[#C5A059] text-xs uppercase tracking-widest font-bold opacity-80 leading-relaxed">
                    Manage Registry, Cohorts,<br/>and the Sanctuary
                  </p>
                  <div className="mt-10 w-16 h-1 bg-[#F4EBD0] mx-auto group-hover:w-32 group-hover:bg-[#C5A059] transition-all rounded-full"></div>
                </button>
              )}
            </div>
          </div>
        );

      case AppView.WAITING_ROOM:
        return (
          <div className="flex flex-col items-center justify-center py-32 text-center animate-fade-in">
            <div className="w-32 h-32 bg-white rounded-[2.5rem] border-4 border-[#F4EBD0] shadow-xl flex items-center justify-center mb-12 animate-pulse">
               <svg className="w-16 h-16 text-[#C5A059]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
            <h2 className="text-5xl font-serif text-[#4A4031] mb-6 font-bold italic">The Waiting Room</h2>
            <p className="text-[#9A7B4F] text-lg font-serif italic max-w-xl mx-auto leading-relaxed mb-10">
              "Patience is the first practice of the Golden Path. A Steward will soon invite you into a sacred space for your journey."
            </p>
            <div className="flex items-center gap-3 px-8 py-4 bg-white rounded-full shadow-md border border-[#F4EBD0]">
               <div className="w-2 h-2 bg-[#C5A059] rounded-full animate-bounce"></div>
               <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-widest">Listening for Invitation...</span>
            </div>
          </div>
        );

      case AppView.MEMBER_DASHBOARD:
        return currentUser ? <MemberDashboard user={currentUser} /> : null;

      case AppView.ADMIN_KEY_ENTRY:
        return (
          <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
            <div className="w-full max-w-md bg-white p-12 rounded-[3.5rem] shadow-2xl border-2 border-[#F4EBD0]">
              <div className="text-center mb-10">
                <div className="w-20 h-20 bg-[#FCF9F2] rounded-[1.5rem] flex items-center justify-center mx-auto mb-6 shadow-inner border border-[#F4EBD0]">
                   <svg className="w-10 h-10 text-[#C5A059]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <h2 className="text-3xl font-serif text-[#4A4031] font-bold italic mb-2">Steward Verification</h2>
                <p className="text-[#C5A059] text-[9px] font-bold uppercase tracking-[0.3em]">Accessing the Inner Circle</p>
              </div>

              <form onSubmit={handleAdminVerify} className="space-y-8">
                <div>
                  <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-3 pl-1">Inner Sanctum Key</label>
                  <input 
                    type="password" 
                    value={adminKeyInput}
                    onChange={(e) => setAdminKeyInput(e.target.value)}
                    className={`w-full px-6 py-4 border-2 rounded-2xl transition-all focus:ring-4 outline-none font-serif tracking-[0.5em] text-center ${verificationError ? 'border-red-300 focus:ring-red-100 bg-red-50' : 'border-[#F4EBD0] focus:border-[#C5A059] focus:ring-[#F4EBD0] bg-[#FCF9F2]'}`}
                    placeholder="••••••••"
                    disabled={isVerifying || attempts >= 5}
                    required
                  />
                  {verificationError && (
                    <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest mt-3 text-center">
                      Key unrecognized. {5 - attempts} attempts remaining.
                    </p>
                  )}
                  {attempts >= 5 && (
                    <p className="text-red-600 text-[10px] font-bold uppercase tracking-widest mt-3 text-center">
                      Registry locked. Consult the Grand Archives.
                    </p>
                  )}
                </div>
                <button 
                  type="submit"
                  disabled={isVerifying || attempts >= 5 || !adminKeyInput}
                  className="w-full py-5 gold-gradient text-white rounded-[2rem] shadow-xl hover:scale-[1.02] transition-all font-bold uppercase tracking-[0.3em] text-[10px] disabled:opacity-50"
                >
                  {isVerifying ? 'Authenticating...' : 'Confirm Identity'}
                </button>
                <button 
                  type="button"
                  onClick={() => setCurrentView(AppView.ROLE_SELECTION)}
                  className="w-full text-[#C5A059] text-[9px] font-bold uppercase tracking-widest hover:text-[#9A7B4F] transition-colors"
                >
                  Return to Crossroads
                </button>
              </form>
            </div>
          </div>
        );

      case AppView.ADMIN_PORTAL:
        return isAdminAuthenticated ? <AdminPortal /> : null;

      case AppView.RESTRICTED:
        return (
          <div className="flex flex-col items-center justify-center py-32 text-center animate-fade-in">
             <div className="w-24 h-24 bg-red-50 rounded-[2rem] border-2 border-red-100 flex items-center justify-center mb-8">
                <svg className="w-12 h-12 text-red-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
             </div>
             <h2 className="text-4xl font-serif text-[#4A4031] mb-4 font-bold italic">Path Restricted</h2>
             <p className="text-[#9A7B4F] text-lg font-serif italic max-w-md mx-auto mb-10">
               "This space is reserved for the Stewards of the Sanctuary."
             </p>
             <button 
                onClick={() => setCurrentView(AppView.ROLE_SELECTION)}
                className="px-10 py-4 border-2 border-[#C5A059] text-[#C5A059] rounded-full font-bold uppercase tracking-widest text-xs hover:bg-[#C5A059] hover:text-white transition-all"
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
    <Layout user={currentUser} onLogout={handleLogout}>
      {renderContent()}
    </Layout>
  );
};

// Add missing default export
export default App;
