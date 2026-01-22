
import React, { useState } from 'react';
import { User } from '../types';
import { StorageService } from '../services/storage';

interface AuthProps {
  onAuthComplete: (user: User) => void;
}

const Auth: React.FC<AuthProps> = ({ onAuthComplete }) => {
  const [email, setEmail] = useState('');
  const [isNewUser, setIsNewUser] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEmailCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    // Reflective delay
    setTimeout(() => {
      // Use the non-guarded lookup method to check email existence
      const user = StorageService.findUserByEmail(email);

      if (user) {
        // Log in the existing user
        const updated = StorageService.saveUser(user);
        onAuthComplete(updated);
      } else {
        // Prepare for registration
        setIsNewUser(true);
      }
      setLoading(false);
    }, 800);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName) return;

    // First user to join the sanctuary is granted the role of Steward (Admin)
    const existingUsers = StorageService._getRawUsers();
    const role = existingUsers.length === 0 ? 'admin' : 'user';

    const newUser: User = {
      userId: Date.now().toString(),
      email: email.toLowerCase(),
      firstName,
      lastName,
      role,
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    };

    const savedUser = StorageService.saveUser(newUser);
    onAuthComplete(savedUser);
  };

  return (
    <div className="flex flex-col items-center justify-center py-12 animate-fade-in">
      <div className="w-full max-w-md bg-white p-12 rounded-[3rem] shadow-2xl border-2 border-[#F4EBD0] relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#F4EBD0]/30 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-[#F4EBD0]/30 rounded-full blur-3xl"></div>

        <div className="text-center mb-12 relative z-10">
          <div className="w-20 h-20 gold-gradient rounded-[2rem] mx-auto mb-8 flex items-center justify-center shadow-xl ring-8 ring-[#F4EBD0]">
             <span className="text-white text-4xl font-serif font-bold">I</span>
          </div>
          <h2 className="text-4xl font-serif text-[#4A4031] mb-3 font-bold">The Sanctuary</h2>
          <p className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.4em] opacity-80">Portal to Accountability</p>
        </div>

        {!isNewUser ? (
          <form onSubmit={handleEmailCheck} className="space-y-10 relative z-10">
            <div className="group">
              <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-4 pl-1 group-focus-within:text-[#9A7B4F] transition-colors">
                Registry Email
              </label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seeker@image.internal"
                className="w-full px-6 py-5 text-xl border-2 border-[#F4EBD0] bg-[#FCF9F2] rounded-3xl transition-all focus:border-[#C5A059] focus:bg-white focus:ring-4 focus:ring-[#F4EBD0]/50 outline-none placeholder:text-[#C5A059]/30 font-medium"
                disabled={loading}
                required
              />
            </div>
            <button 
              type="submit"
              disabled={loading || !email}
              className="w-full py-5 gold-gradient text-white rounded-[2rem] shadow-xl hover:shadow-2xl hover:scale-[1.02] transition-all font-bold uppercase tracking-[0.3em] text-xs disabled:opacity-50 flex items-center justify-center gap-3"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Consulting Registry...
                </>
              ) : 'Seek Entry'}
            </button>
          </form>
        ) : (
          <div className="animate-fade-in relative z-10">
             <div className="p-6 bg-[#FCF9F2] rounded-2xl border-2 border-[#F4EBD0] mb-8 shadow-inner">
                <p className="text-xs text-[#9A7B4F] italic text-center leading-relaxed font-serif">
                  "Your email is new to our records. Welcome. <br/>By inscribing your name, you begin your path toward authentic growth."
                </p>
             </div>
             <form onSubmit={handleRegister} className="space-y-6">
               <div>
                <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-2 pl-1">Given Name</label>
                <input 
                  type="text" 
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-6 py-4 border-2 border-[#F4EBD0] rounded-2xl transition-all focus:border-[#C5A059] focus:ring-4 focus:ring-[#F4EBD0]/50 outline-none font-medium"
                  placeholder="First Name"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-2 pl-1">Family Name</label>
                <input 
                  type="text" 
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-6 py-4 border-2 border-[#F4EBD0] rounded-2xl transition-all focus:border-[#C5A059] focus:ring-4 focus:ring-[#F4EBD0]/50 outline-none font-medium"
                  placeholder="Last Name"
                  required
                />
              </div>
              <div className="pt-6 space-y-4">
                <button 
                  type="submit"
                  className="w-full py-5 gold-gradient text-white rounded-[2rem] shadow-xl hover:shadow-2xl hover:scale-[1.02] transition-all font-bold uppercase tracking-[0.3em] text-xs"
                >
                  Confirm Inscription
                </button>
                <button 
                  type="button"
                  onClick={() => setIsNewUser(false)}
                  className="w-full py-2 text-[#C5A059] text-[9px] font-bold uppercase tracking-widest hover:text-[#9A7B4F] transition-colors"
                >
                  Return to Email Entry
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
      <p className="mt-12 text-[#C5A059] text-[9px] uppercase tracking-[0.5em] font-medium opacity-60">
        Authenticity • Presence • Growth
      </p>
    </div>
  );
};

export default Auth;
