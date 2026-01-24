
import React, { useState, useEffect, useMemo } from 'react';
import { User, Cohort, UserRole } from '../types';
import { StorageService } from '../services/storage';
import { MOODS } from '../constants';

const AdminPortal: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [activeTab, setActiveTab] = useState<'registry' | 'cohorts' | 'waiting'>('cohorts');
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
    if (window.confirm("Dissolve this cohort? All members will return to the waiting room.")) {
      StorageService.deleteCohort(cohortId);
      loadData();
    }
  };

  const handleAssign = (userId: string, cohortId: string) => {
    StorageService.assignUserToCohort(userId, cohortId);
    loadData();
  };

  const handleRemoveMember = (userId: string) => {
    if (window.confirm("Return this seeker to the waiting room?")) {
      StorageService.removeUserFromCohort(userId);
      loadData();
    }
  };

  const waitingUsers = useMemo(() => users.filter(u => !u.cohortId), [users]);
  const selectedCohort = useMemo(() => cohorts.find(c => c.cohortId === selectedCohortId), [cohorts, selectedCohortId]);
  const cohortMembers = useMemo(() => users.filter(u => u.cohortId === selectedCohortId), [users, selectedCohortId]);
  const cohortAggregates = useMemo(() => selectedCohortId ? StorageService.getCohortAggregates(selectedCohortId) : null, [selectedCohortId, users]);

  return (
    <div className="space-y-10 animate-fade-in max-w-6xl mx-auto">
      {/* Steward Navigation */}
      <div className="flex justify-center gap-8 border-b border-[#F4EBD0] pb-6">
        {[
          { id: 'cohorts', label: 'Sacred Cohorts', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
          { id: 'registry', label: 'All Seekers', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
          { id: 'waiting', label: 'Waiting Room', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' }
        ].map(tab => (
          <button 
            key={tab.id}
            onClick={() => { setActiveTab(tab.id as any); setSelectedCohortId(null); }}
            className={`flex flex-col items-center gap-3 transition-all ${activeTab === tab.id ? 'text-[#C5A059]' : 'text-[#9A7B4F] opacity-40 hover:opacity-100'}`}
          >
            <div className={`p-4 rounded-2xl border-2 ${activeTab === tab.id ? 'bg-white border-[#C5A059] shadow-lg' : 'border-transparent'}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d={tab.icon}></path></svg>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.3em]">{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'registry' && (
        <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl border-2 border-[#F4EBD0] animate-fade-in">
          <h2 className="text-3xl font-serif text-[#4A4031] font-bold italic mb-8">The Grand Registry</h2>
          <div className="overflow-x-auto rounded-[2rem] border border-[#F4EBD0]">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#FCF9F2] border-b border-[#F4EBD0]">
                  <th className="px-8 py-5 text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">Seeker</th>
                  <th className="px-8 py-5 text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">Assigned Cohort</th>
                  <th className="px-8 py-5 text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">Last Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4EBD0]">
                {users.map(user => (
                  <tr key={user.userId} className="hover:bg-[#FCF9F2]/50 transition-colors">
                    <td className="px-8 py-6">
                      <p className="font-serif text-lg text-[#4A4031] font-bold">{user.firstName} {user.lastName}</p>
                      <p className="text-[10px] text-[#C5A059] uppercase tracking-widest">{user.email}</p>
                    </td>
                    <td className="px-8 py-6">
                      <select 
                        value={user.cohortId || ""}
                        onChange={(e) => handleAssign(user.userId, e.target.value)}
                        className="w-full bg-white border-2 border-[#F4EBD0] rounded-xl px-4 py-2 text-xs text-[#4A4031] font-medium"
                      >
                        <option value="">No Assignment</option>
                        {cohorts.map(c => <option key={c.cohortId} value={c.cohortId}>{c.name}</option>)}
                      </select>
                    </td>
                    <td className="px-8 py-6">
                       <span className="text-[10px] text-[#9A7B4F] font-bold uppercase tracking-widest">{new Date(user.lastLoginAt).toLocaleDateString()}</span>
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
          <div className="bg-white p-10 rounded-[3rem] shadow-xl border-2 border-[#F4EBD0]">
            <form onSubmit={handleCreateCohort} className="flex flex-col md:flex-row items-end gap-6">
              <div className="flex-grow">
                <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-3 pl-1">Establish New Sacred Space</label>
                <input type="text" placeholder="e.g. Winter Dawn Cohort" value={newCohortName} onChange={(e) => setNewCohortName(e.target.value)} className="w-full px-6 py-4 border-2 border-[#F4EBD0] bg-[#FCF9F2] rounded-2xl focus:border-[#C5A059] outline-none font-serif italic text-lg" required />
              </div>
              <button type="submit" className="px-12 py-5 gold-gradient text-white rounded-2xl shadow-xl font-bold uppercase tracking-widest text-[11px]">Inscribe Cohort</button>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {cohorts.map(cohort => (
              <div key={cohort.cohortId} 
                onClick={() => setSelectedCohortId(cohort.cohortId)}
                className={`bg-white p-10 rounded-[3rem] shadow-xl border-2 transition-all cursor-pointer relative overflow-hidden ${selectedCohortId === cohort.cohortId ? 'border-[#C5A059] ring-8 ring-[#F4EBD0]' : 'border-[#F4EBD0] hover:border-[#C5A059]/40'}`}
              >
                <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic mb-4">{cohort.name}</h3>
                <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest text-[#C5A059]">
                  <span>{cohort.memberIds.length} Members</span>
                  <button onClick={(e) => { e.stopPropagation(); handleDeleteCohort(cohort.cohortId); }} className="text-red-400 hover:text-red-600">Dissolve</button>
                </div>
              </div>
            ))}
          </div>

          {selectedCohort && cohortAggregates && (
            <div className="space-y-10 animate-fade-in">
              <div className="bg-white p-12 rounded-[4rem] shadow-2xl border-2 border-[#C5A059]/40 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-[#F4EBD0]/20 rounded-bl-full pointer-events-none"></div>
                <div className="relative z-10">
                  <span className="px-4 py-1.5 bg-[#FCF9F2] text-[#C5A059] text-[9px] font-bold uppercase tracking-[0.4em] rounded-full border border-[#F4EBD0] mb-6 inline-block">Vitality Dashboard</span>
                  <h2 className="text-4xl font-serif text-[#4A4031] font-bold italic mb-12">{selectedCohort.name} Health</h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
                     <div className="p-8 bg-[#FCF9F2] rounded-[2.5rem] border border-[#F4EBD0] text-center">
                        <div className="relative w-32 h-32 mx-auto mb-6 flex items-center justify-center">
                           <svg className="w-full h-full transform -rotate-90"><circle cx="64" cy="64" r="56" fill="none" stroke="#F4EBD0" strokeWidth="8" /><circle cx="64" cy="64" r="56" fill="none" stroke="url(#goldGradient)" strokeWidth="8" strokeDasharray={2 * Math.PI * 56} strokeDashoffset={2 * Math.PI * 56 * (1 - cohortAggregates.averageIntegrity / 100)} strokeLinecap="round" /></svg>
                           <div className="absolute text-2xl font-serif font-bold text-[#4A4031]">{cohortAggregates.averageIntegrity}%</div>
                        </div>
                        <p className="text-[10px] font-bold text-[#C5A059] uppercase tracking-widest">Cohort Integrity</p>
                     </div>
                     <div className="p-8 bg-[#FCF9F2] rounded-[2.5rem] border border-[#F4EBD0] text-center flex flex-col justify-center">
                        <p className="text-4xl font-serif font-bold text-[#4A4031] mb-2">{cohortAggregates.totalMinutes}</p>
                        <p className="text-[10px] font-bold text-[#C5A059] uppercase tracking-widest">Shared Minutes Honored</p>
                     </div>
                     <div className="p-8 bg-[#FCF9F2] rounded-[2.5rem] border border-[#F4EBD0] text-center flex flex-col justify-center">
                        <div className="flex flex-wrap justify-center gap-2 mb-4">
                          {Object.entries(cohortAggregates.moodCounts).map(([mood, count]) => (
                            <div key={mood} className="px-3 py-1 bg-white rounded-full border border-[#F4EBD0] text-[9px] font-bold flex items-center gap-1">
                              <span>{MOODS.find(m => m.label === mood)?.emoji}</span>
                              <span className="text-[#9A7B4F]">{count}</span>
                            </div>
                          ))}
                        </div>
                        <p className="text-[10px] font-bold text-[#C5A059] uppercase tracking-widest">Collective Energy</p>
                     </div>
                  </div>

                  <div className="border-t border-[#F4EBD0] pt-10">
                     <h4 className="text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-6">Cohort Registry Management</h4>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {cohortMembers.map(member => (
                          <div key={member.userId} className="flex items-center justify-between p-6 bg-[#FCF9F2] rounded-3xl border border-[#F4EBD0] group">
                             <div>
                                <p className="font-serif font-bold text-[#4A4031]">{member.firstName} {member.lastName}</p>
                                <p className="text-[9px] text-[#C5A059] uppercase tracking-widest">Inscribed: {new Date(member.createdAt).toLocaleDateString()}</p>
                             </div>
                             <button onClick={() => handleRemoveMember(member.userId)} className="text-red-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                          </div>
                        ))}
                     </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'waiting' && (
        <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl border-2 border-[#F4EBD0] text-center animate-fade-in">
          <h2 className="text-3xl font-serif text-[#4A4031] font-bold italic mb-8">The Waiting Room</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {waitingUsers.map(user => (
              <div key={user.userId} className="p-8 bg-[#FCF9F2] rounded-[3rem] border-2 border-[#F4EBD0] text-left group">
                <p className="text-xl font-serif font-bold text-[#4A4031] mb-1">{user.firstName} {user.lastName}</p>
                <p className="text-[9px] text-[#C5A059] uppercase tracking-widest font-bold mb-6">{user.email}</p>
                <select onChange={(e) => handleAssign(user.userId, e.target.value)} className="w-full bg-white border-2 border-[#F4EBD0] rounded-xl px-4 py-3 text-[10px] font-bold uppercase tracking-widest focus:border-[#C5A059]">
                  <option value="">Invite to Cohort...</option>
                  {cohorts.map(c => <option key={c.cohortId} value={c.cohortId}>{c.name}</option>)}
                </select>
              </div>
            ))}
            {waitingUsers.length === 0 && <p className="col-span-full py-16 text-[#C5A059] italic font-serif">All seekers have found their paths.</p>}
          </div>
        </div>
      )}

      <div className="max-w-xl mx-auto p-8 bg-[#FCF9F2] rounded-[2.5rem] border border-[#C5A059]/20 text-center">
        <div className="flex justify-center gap-3 mb-4">
           {[...Array(3)].map((_, i) => <div key={i} className="w-1.5 h-1.5 bg-[#C5A059]/40 rounded-full"></div>)}
        </div>
        <p className="text-[10px] text-[#C5A059] font-bold uppercase tracking-[0.2em] leading-relaxed">
          Steward Guard: Private goals and reflections are strictly withheld <br/> from the administrative interface to protect the sanctity of individual growth.
        </p>
      </div>
    </div>
  );
};

export default AdminPortal;
