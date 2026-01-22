
import React, { useState, useEffect, useMemo } from 'react';
import { User, Cohort, UserRole } from '../types';
import { StorageService } from '../services/storage';

const AdminPortal: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [activeTab, setActiveTab] = useState<'registry' | 'cohorts' | 'waiting'>('registry');
  const [newCohortName, setNewCohortName] = useState('');
  const [selectedCohortId, setSelectedCohortId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setUsers(StorageService.getUsers());
    setCohorts(StorageService.getCohorts());
  };

  const handleCreateCohort = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCohortName.trim()) return;
    StorageService.addCohort(newCohortName);
    setNewCohortName('');
    loadData();
  };

  const handleDeleteCohort = (cohortId: string) => {
    if (window.confirm("Are you sure you wish to dissolve this cohort? Members will be returned to the waiting room.")) {
      StorageService.deleteCohort(cohortId);
      loadData();
    }
  };

  const handleAssign = (userId: string, cohortId: string) => {
    StorageService.assignUserToCohort(userId, cohortId);
    loadData();
  };

  const handleRemoveMember = (userId: string) => {
    if (window.confirm("Remove this seeker from their current path?")) {
      StorageService.removeUserFromCohort(userId);
      loadData();
    }
  };

  const handleRoleToggle = (user: User) => {
    const newRole: UserRole = user.role === 'admin' ? 'user' : 'admin';
    const updatedUser = { ...user, role: newRole };
    StorageService.saveUser(updatedUser);
    loadData();
  };

  const waitingUsers = useMemo(() => users.filter(u => !u.cohortId), [users]);
  
  const selectedCohort = useMemo(() => 
    cohorts.find(c => c.cohortId === selectedCohortId), 
    [cohorts, selectedCohortId]
  );

  const cohortMembers = useMemo(() => 
    users.filter(u => u.cohortId === selectedCohortId),
    [users, selectedCohortId]
  );

  return (
    <div className="space-y-10 animate-fade-in max-w-6xl mx-auto">
      {/* Steward Navigation */}
      <div className="flex justify-center gap-8 md:gap-16 border-b border-[#F4EBD0] pb-6">
        {[
          { id: 'registry', label: 'All Seekers', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
          { id: 'cohorts', label: 'Sacred Cohorts', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
          { id: 'waiting', label: 'Waiting Room', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => { setActiveTab(tab.id as any); setSelectedCohortId(null); }}
            className={`flex flex-col items-center gap-3 transition-all ${activeTab === tab.id ? 'text-[#C5A059] scale-105' : 'text-[#9A7B4F] opacity-50 hover:opacity-100'}`}
          >
            <div className={`p-4 rounded-2xl border-2 ${activeTab === tab.id ? 'bg-white border-[#C5A059] shadow-lg ring-4 ring-[#F4EBD0]' : 'border-transparent'}`}>
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d={tab.icon}></path></svg>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.3em]">{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'registry' && (
        <div className="bg-white p-10 rounded-[3rem] shadow-2xl border-2 border-[#F4EBD0] animate-fade-in">
          <div className="flex justify-between items-end mb-10">
            <div>
              <h2 className="text-3xl font-serif text-[#4A4031] font-bold italic">The Grand Registry</h2>
              <p className="text-[#C5A059] text-[10px] font-bold uppercase tracking-widest mt-2">Every soul currently seeking the path</p>
            </div>
            <div className="text-right">
              <span className="text-4xl font-serif font-bold gold-text-gradient">{users.length}</span>
              <p className="text-[10px] text-[#9A7B4F] uppercase font-bold tracking-widest">Total Seekers</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[2rem] border border-[#F4EBD0] shadow-inner">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#FCF9F2] border-b border-[#F4EBD0]">
                  <th className="px-8 py-5 text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.2em]">Initiate</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.2em]">Assigned Space</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.2em]">Role</th>
                  <th className="px-8 py-5 text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.2em]">Presence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EBD0]">
                {users.map(user => (
                  <tr key={user.userId} className="hover:bg-[#FCF9F2]/50 transition-colors">
                    <td className="px-8 py-6">
                      <p className="font-serif text-lg text-[#4A4031] font-bold">{user.firstName} {user.lastName}</p>
                      <p className="text-[10px] text-[#C5A059] uppercase tracking-widest mt-1">{user.email}</p>
                    </td>
                    <td className="px-8 py-6">
                      <select 
                        value={user.cohortId || ""}
                        onChange={(e) => handleAssign(user.userId, e.target.value)}
                        className="w-full bg-white border-2 border-[#F4EBD0] rounded-xl px-4 py-2.5 text-sm text-[#4A4031] font-medium focus:ring-4 focus:ring-[#F4EBD0] transition-all"
                      >
                        <option value="">Awaiting Invitation...</option>
                        {cohorts.map(c => (
                          <option key={c.cohortId} value={c.cohortId}>{c.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-8 py-6">
                      <button 
                        onClick={() => handleRoleToggle(user)}
                        className={`text-[9px] font-bold uppercase tracking-widest px-4 py-2 rounded-full border-2 transition-all ${user.role === 'admin' ? 'border-[#C5A059] text-[#C5A059] bg-[#F4EBD0]/20' : 'border-[#F4EBD0] text-[#9A7B4F] hover:border-[#C5A059]'}`}
                      >
                        {user.role}
                      </button>
                    </td>
                    <td className="px-8 py-6">
                       <p className="text-[10px] text-[#9A7B4F] font-bold uppercase tracking-widest">
                         Last seen: {new Date(user.lastLoginAt).toLocaleDateString()}
                       </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'cohorts' && (
        <div className="space-y-10 animate-fade-in">
          {/* Cohort Creator */}
          <div className="bg-white p-10 rounded-[3rem] shadow-xl border-2 border-[#F4EBD0]">
            <form onSubmit={handleCreateCohort} className="flex flex-col md:flex-row items-end gap-6">
              <div className="flex-grow">
                <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-3 pl-1">Establish New Sacred Space</label>
                <input 
                  type="text" 
                  placeholder="e.g. Winter Dawn Cohort"
                  value={newCohortName}
                  onChange={(e) => setNewCohortName(e.target.value)}
                  className="w-full px-6 py-4 border-2 border-[#F4EBD0] bg-[#FCF9F2] rounded-2xl focus:border-[#C5A059] outline-none font-serif italic text-lg"
                  required
                />
              </div>
              <button 
                type="submit"
                className="px-12 py-5 gold-gradient text-white rounded-2xl shadow-xl hover:scale-105 transition-all font-bold uppercase tracking-widest text-[11px]"
              >
                Inscribe Cohort
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {cohorts.map(cohort => (
              <div key={cohort.cohortId} 
                onClick={() => setSelectedCohortId(cohort.cohortId)}
                className={`bg-white p-10 rounded-[3rem] shadow-xl border-2 transition-all cursor-pointer relative overflow-hidden group ${selectedCohortId === cohort.cohortId ? 'border-[#C5A059] ring-8 ring-[#F4EBD0]' : 'border-[#F4EBD0] hover:border-[#C5A059]/40'}`}
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#F4EBD0]/20 rounded-bl-full transition-transform group-hover:scale-110"></div>
                <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic mb-4">{cohort.name}</h3>
                
                <div className="space-y-6 relative z-10">
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-[#C5A059]">{cohort.memberIds.length} Members</span>
                    <span className="text-[#9A7B4F]">{cohort.status}</span>
                  </div>
                  
                  <div className="h-1.5 w-full bg-[#FCF9F2] rounded-full overflow-hidden border border-[#F4EBD0]">
                    <div className="h-full gold-gradient" style={{ width: `${Math.min(100, (cohort.memberIds.length / 10) * 100)}%` }}></div>
                  </div>

                  <div className="flex justify-between items-center pt-4">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteCohort(cohort.cohortId); }}
                      className="text-[9px] font-bold text-red-400 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      Dissolve Space
                    </button>
                    <span className="text-[9px] text-[#9A7B4F] font-bold uppercase tracking-widest">Created {new Date(cohort.startDate).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedCohort && (
            <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl border-2 border-[#C5A059]/40 animate-fade-in">
               <div className="flex justify-between items-start mb-10 border-b border-[#F4EBD0] pb-8">
                  <div>
                    <h4 className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.4em] mb-3">Currently Viewing</h4>
                    <h2 className="text-4xl font-serif text-[#4A4031] font-bold italic">{selectedCohort.name}</h2>
                  </div>
                  <div className="flex gap-4">
                    <div className="text-center px-8 py-4 bg-[#FCF9F2] rounded-3xl border border-[#F4EBD0]">
                      <p className="text-3xl font-serif font-bold text-[#4A4031]">{cohortMembers.length}</p>
                      <p className="text-[9px] font-bold uppercase tracking-widest text-[#C5A059]">Seekers</p>
                    </div>
                  </div>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 {cohortMembers.map(member => (
                   <div key={member.userId} className="flex items-center justify-between p-6 bg-[#FCF9F2] rounded-[2.5rem] border-2 border-[#F4EBD0] group hover:border-[#C5A059] transition-all">
                      <div className="flex items-center gap-6">
                        <div className="w-14 h-14 gold-gradient rounded-2xl flex items-center justify-center text-white shadow-lg">
                           <span className="text-xl font-serif font-bold">{member.firstName[0]}{member.lastName[0]}</span>
                        </div>
                        <div>
                          <p className="text-lg font-serif font-bold text-[#4A4031]">{member.firstName} {member.lastName}</p>
                          <p className="text-[9px] text-[#C5A059] uppercase tracking-widest font-bold">Inscribed {new Date(member.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => handleRemoveMember(member.userId)}
                        className="p-3 text-[#9A7B4F] hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        title="Remove from cohort"
                      >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6"></path></svg>
                      </button>
                   </div>
                 ))}
                 {cohortMembers.length === 0 && (
                   <div className="col-span-full py-16 text-center text-[#9A7B4F] italic opacity-50 font-serif text-lg">
                     This space awaits its inhabitants. Assign seekers from the waiting room.
                   </div>
                 )}
               </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'waiting' && (
        <div className="space-y-10 animate-fade-in max-w-4xl mx-auto">
          <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl border-2 border-[#F4EBD0] text-center">
            <h2 className="text-4xl font-serif text-[#4A4031] font-bold italic mb-3">The Waiting Room</h2>
            <p className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.4em] mb-12">Seekers awaiting their sacred space</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
               {waitingUsers.map(user => (
                 <div key={user.userId} className="p-8 bg-[#FCF9F2] rounded-[3rem] border-2 border-[#F4EBD0] text-left relative overflow-hidden group hover:border-[#C5A059] transition-all">
                    <div className="flex flex-col gap-6 relative z-10">
                      <div>
                        <h4 className="text-2xl font-serif text-[#4A4031] font-bold italic">{user.firstName} {user.lastName}</h4>
                        <p className="text-[10px] text-[#C5A059] uppercase tracking-widest font-bold mt-1">{user.email}</p>
                      </div>
                      <div className="space-y-3">
                         <label className="block text-[9px] font-bold text-[#9A7B4F] uppercase tracking-widest">Assign to Cohort</label>
                         <select 
                            onChange={(e) => handleAssign(user.userId, e.target.value)}
                            className="w-full bg-white border-2 border-[#F4EBD0] rounded-xl px-4 py-3 text-xs text-[#4A4031] font-bold focus:ring-4 focus:ring-[#F4EBD0] transition-all"
                         >
                            <option value="">Choose Space...</option>
                            {cohorts.map(c => (
                              <option key={c.cohortId} value={c.cohortId}>{c.name}</option>
                            ))}
                         </select>
                      </div>
                    </div>
                    <div className="absolute bottom-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity">
                       <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>
                    </div>
                 </div>
               ))}
               {waitingUsers.length === 0 && (
                 <div className="col-span-full py-20 bg-white border-4 border-dashed border-[#F4EBD0] rounded-[3rem]">
                   <p className="text-xl font-serif italic text-[#C5A059]">All seekers have been safely assigned to their paths.</p>
                 </div>
               )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Safety Notice */}
      <div className="max-w-xl mx-auto p-6 bg-[#FCF9F2] rounded-3xl border border-[#C5A059]/20 text-center">
        <p className="text-[10px] text-[#C5A059] font-bold uppercase tracking-widest leading-relaxed">
          Steward Guard: Private user reflections and specific goal entries are strictly withheld <br/> to maintain the sanctity of each individual journey.
        </p>
      </div>
    </div>
  );
};

export default AdminPortal;
