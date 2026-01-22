
import React, { useState, useEffect } from 'react';
import { User, Goal, CheckIn, Cohort, GoalLog, GoalStatus, WeeklyEvaluation } from '../types';
import { StorageService } from '../services/storage';
import { GeminiService } from '../services/geminiService';
import { MOODS } from '../constants';

interface MemberDashboardProps {
  user: User;
}

const MemberDashboard: React.FC<MemberDashboardProps> = ({ user }) => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [evaluations, setEvaluations] = useState<WeeklyEvaluation[]>([]);
  const [activeTab, setActiveTab] = useState<'daily' | 'summation'>('daily');

  // Goal Form State
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('');
  const [goalFrequency, setGoalFrequency] = useState(3);
  const [goalDuration, setGoalDuration] = useState(30);
  const [goalEndDate, setGoalEndDate] = useState('');

  // Check-In Form State
  const [showCheckInForm, setShowCheckInForm] = useState(false);
  const [checkInMood, setCheckInMood] = useState('');
  const [checkInReflection, setCheckInReflection] = useState('');
  const [currentGoalLogs, setCurrentGoalLogs] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Evaluation State
  const [isEvaluating, setIsEvaluating] = useState(false);

  useEffect(() => {
    setGoals(StorageService.getGoals(user.userId));
    const allCheckIns = StorageService.getCheckIns(user.userId);
    setCheckIns(allCheckIns.reverse());
    setEvaluations(StorageService.getEvaluations(user.userId).reverse());

    if (user.cohortId) {
      const cohorts = StorageService.getCohorts();
      const userCohort = cohorts.find(c => c.cohortId === user.cohortId);
      if (userCohort) setCohort(userCohort);
    }
  }, [user.userId, user.cohortId]);

  const resetGoalForm = () => {
    setGoalTitle('');
    setGoalCategory('');
    setGoalFrequency(3);
    setGoalDuration(30);
    setGoalEndDate('');
    setEditingGoal(null);
    setShowGoalForm(false);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    
    const goal: Goal = {
      goalId: editingGoal?.goalId || Date.now().toString(),
      userId: user.userId,
      title: goalTitle,
      description: '',
      category: goalCategory,
      frequency: goalFrequency,
      durationMinutes: goalDuration,
      startDate: editingGoal?.startDate || Date.now(),
      endDate: goalEndDate ? new Date(goalEndDate).getTime() : Date.now() + (30 * 24 * 60 * 60 * 1000),
      status: editingGoal?.status || 'active',
      createdAt: editingGoal?.createdAt || Date.now(),
    };

    if (editingGoal) {
      StorageService.updateGoal(goal);
      setGoals(goals.map(g => g.goalId === goal.goalId ? goal : g));
    } else {
      StorageService.addGoal(goal);
      setGoals([...goals, goal]);
    }
    resetGoalForm();
  };

  const handleToggleStatus = (goal: Goal) => {
    const nextStatus: GoalStatus = goal.status === 'active' ? 'paused' : 'active';
    const updated = { ...goal, status: nextStatus };
    StorageService.updateGoal(updated);
    setGoals(goals.map(g => g.goalId === goal.goalId ? updated : g));
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInMood || !checkInReflection) return;

    setIsSubmitting(true);
    const goalLogs: GoalLog[] = (Object.entries(currentGoalLogs) as [string, number][])
      .filter(([_, mins]) => mins > 0)
      .map(([id, mins]) => ({ goalId: id, minutesSpent: mins }));

    const aiResponse = await GeminiService.generateReflection(
      checkInReflection, 
      checkInMood, 
      goalLogs.map(l => l.goalId), 
      goals.length
    );

    const checkIn: CheckIn = {
      checkInId: Date.now().toString(),
      userId: user.userId,
      date: new Date().toISOString().split('T')[0],
      mood: checkInMood,
      reflection: checkInReflection,
      goalLogs: goalLogs,
      aiResponse
    };

    StorageService.saveCheckIn(checkIn);
    setCheckIns([checkIn, ...checkIns]);
    setShowCheckInForm(false);
    setCheckInReflection('');
    setCheckInMood('');
    setCurrentGoalLogs({});
    setIsSubmitting(false);
  };

  const generateWeeklySummation = async (weekNum: number) => {
    if (!cohort) return;
    setIsEvaluating(true);

    const startOfWeek = new Date(cohort.startDate + (weekNum - 1) * 7 * 24 * 60 * 60 * 1000);
    const endOfWeek = new Date(startOfWeek.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    const weekCheckIns = checkIns.filter(ci => {
      const d = new Date(ci.date);
      return d >= startOfWeek && d < endOfWeek;
    });

    const goalStats = goals.filter(g => g.status !== 'archived').map(goal => {
      const honoredDays = new Set(
        weekCheckIns
          .filter(ci => ci.goalLogs.some(log => log.goalId === goal.goalId && log.minutesSpent > 0))
          .map(ci => ci.date)
      ).size;
      
      return {
        goalId: goal.goalId,
        title: goal.title,
        planned: goal.frequency,
        honored: honoredDays,
        consistency: Math.min(100, Math.round((honoredDays / goal.frequency) * 100))
      };
    });

    const overallConsistency = goalStats.length > 0 
      ? Math.round(goalStats.reduce((acc, curr) => acc + curr.consistency, 0) / goalStats.length)
      : 0;

    const aiSummary = await GeminiService.generateWeeklySummary({
      weekNumber: weekNum,
      goalStats,
      reflections: weekCheckIns.map(ci => ci.reflection),
      overallConsistency
    });

    const newEval: WeeklyEvaluation = {
      evaluationId: Date.now().toString(),
      userId: user.userId,
      weekNumber: weekNum,
      startDate: startOfWeek.toISOString().split('T')[0],
      endDate: endOfWeek.toISOString().split('T')[0],
      goalStats,
      overallConsistency,
      aiSummary,
      createdAt: Date.now()
    };

    StorageService.saveEvaluation(newEval);
    setEvaluations(StorageService.getEvaluations(user.userId).reverse());
    setIsEvaluating(false);
  };

  const getCurrentWeek = () => {
    if (!cohort) return 1;
    const diff = Date.now() - cohort.startDate;
    return Math.max(1, Math.ceil(diff / (7 * 24 * 60 * 60 * 1000)));
  };

  const getWeeklyPresence = () => {
    const presence = [];
    const today = new Date();
    const currentDay = today.getDay();
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(today.getDate() - (currentDay - i));
      const dateStr = d.toISOString().split('T')[0];
      const hasEntry = checkIns.some(ci => ci.date === dateStr);
      presence.push({ day: ['S','M','T','W','T','F','S'][i], active: hasEntry, isToday: i === currentDay });
    }
    return presence;
  };

  return (
    <div className="space-y-12 animate-fade-in pb-20">
      {/* 1. Header & Weekly Context */}
      <section className="bg-white p-10 md:p-14 rounded-[3.5rem] shadow-2xl border-2 border-[#F4EBD0] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#F4EBD0]/20 rounded-bl-full -z-0"></div>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div>
            <div className="flex items-center gap-4 mb-4">
              <span className="px-4 py-1.5 bg-[#F4EBD0] text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.3em] rounded-full border border-[#C5A059]/20">
                Week {getCurrentWeek()} Journey
              </span>
            </div>
            <h2 className="text-5xl font-serif text-[#4A4031] font-bold tracking-tight italic">
              {cohort?.name || "The Silent Path"}
            </h2>
            <p className="mt-4 text-[#9A7B4F] text-lg font-serif italic max-w-xl opacity-80">
              "Honoring the space between intention and action."
            </p>
          </div>
          <div className="bg-[#FCF9F2] p-8 rounded-[2.5rem] border border-[#F4EBD0] shadow-inner min-w-[320px]">
            <h4 className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.3em] mb-6 text-center">Luminous Presence</h4>
            <div className="flex justify-between items-center gap-3">
              {getWeeklyPresence().map((day, idx) => (
                <div key={idx} className="flex flex-col items-center gap-3">
                  <div className={`w-9 h-9 rounded-full border-2 transition-all duration-1000 flex items-center justify-center ${day.active ? 'gold-gradient border-transparent shadow-lg' : 'border-[#F4EBD0] bg-white'} ${day.isToday ? 'ring-4 ring-[#F4EBD0]' : ''}`}>
                    {day.active && <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"></div>}
                  </div>
                  <span className={`text-[9px] font-bold ${day.isToday ? 'text-[#C5A059]' : 'text-[#9A7B4F]/40'}`}>{day.day}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="flex justify-center gap-12 border-b border-[#F4EBD0] pb-4">
        <button 
          onClick={() => setActiveTab('daily')}
          className={`text-[10px] font-bold uppercase tracking-[0.4em] pb-2 transition-all ${activeTab === 'daily' ? 'text-[#C5A059] border-b-2 border-[#C5A059]' : 'text-[#9A7B4F] opacity-50'}`}
        >
          Daily Thread
        </button>
        <button 
          onClick={() => setActiveTab('summation')}
          className={`text-[10px] font-bold uppercase tracking-[0.4em] pb-2 transition-all ${activeTab === 'summation' ? 'text-[#C5A059] border-b-2 border-[#C5A059]' : 'text-[#9A7B4F] opacity-50'}`}
        >
          Weekly Summation
        </button>
      </div>

      {activeTab === 'daily' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Pillars Management */}
          <aside className="lg:col-span-4 space-y-8">
            <div className="bg-white p-10 rounded-[3rem] shadow-xl border-2 border-[#F4EBD0]">
              <div className="flex justify-between items-center mb-10">
                 <h3 className="text-2xl font-serif text-[#4A4031] font-bold italic">The Pillars</h3>
                 <button 
                  onClick={() => setShowGoalForm(true)}
                  className="w-10 h-10 rounded-full gold-gradient text-white flex items-center justify-center shadow-lg hover:scale-110 transition-all"
                 >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                 </button>
              </div>

              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                {goals.length === 0 && !showGoalForm && (
                  <div className="py-12 text-center opacity-40">
                     <p className="text-xs text-[#C5A059] italic px-4 font-serif">Awaiting your first intention...</p>
                  </div>
                )}

                {showGoalForm && (
                  <form onSubmit={handleSaveGoal} className="p-6 bg-[#FCF9F2] rounded-3xl border-2 border-[#C5A059]/20 space-y-6 animate-fade-in mb-8">
                    <div>
                      <label className="block text-[9px] font-bold text-[#C5A059] uppercase tracking-widest mb-2">Title</label>
                      <input type="text" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} className="w-full px-4 py-3 rounded-xl border-2 italic text-sm" placeholder="e.g. Daily Silence" required />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[9px] font-bold text-[#C5A059] uppercase tracking-widest mb-2">Times/Week</label>
                        <input type="number" min="1" max="7" value={goalFrequency} onChange={(e) => setGoalFrequency(parseInt(e.target.value))} className="w-full px-4 py-3 rounded-xl border-2 italic text-sm" />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-[#C5A059] uppercase tracking-widest mb-2">Min/Session</label>
                        <input type="number" step="5" value={goalDuration} onChange={(e) => setGoalDuration(parseInt(e.target.value))} className="w-full px-4 py-3 rounded-xl border-2 italic text-sm" />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="submit" className="flex-grow py-3 gold-gradient text-white text-[10px] font-bold uppercase rounded-xl tracking-widest shadow-md">Establish</button>
                      <button type="button" onClick={resetGoalForm} className="px-4 py-3 bg-white text-[#9A7B4F] text-[10px] font-bold uppercase rounded-xl border-2">Cancel</button>
                    </div>
                  </form>
                )}

                {goals.map(goal => (
                  <div key={goal.goalId} className={`group p-6 rounded-[2rem] border-2 transition-all ${goal.status === 'paused' ? 'bg-gray-50 border-dashed border-[#F4EBD0] opacity-60' : 'bg-white border-[#F4EBD0] hover:border-[#C5A059] hover:shadow-lg'}`}>
                    <div className="flex justify-between items-start mb-4">
                      <h4 className={`text-lg font-serif font-bold ${goal.status === 'paused' ? 'text-[#9A7B4F] italic' : 'text-[#4A4031]'}`}>{goal.title}</h4>
                      <button onClick={() => handleToggleStatus(goal)} className="text-[#C5A059] hover:text-[#9A7B4F] opacity-0 group-hover:opacity-100 transition-opacity">
                        {goal.status === 'active' ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path></svg>
                        )}
                      </button>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5 px-3 py-1 bg-[#FCF9F2] rounded-full border border-[#F4EBD0]">
                        <span className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">{goal.frequency}x Week</span>
                      </div>
                      <div className="flex items-center gap-1.5 px-3 py-1 bg-[#FCF9F2] rounded-full border border-[#F4EBD0]">
                        <span className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">{goal.durationMinutes}m</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Reflection Stream & Check-In */}
          <main className="lg:col-span-8 space-y-10">
            {!showCheckInForm ? (
              <button 
                onClick={() => setShowCheckInForm(true)}
                className="w-full bg-white p-12 rounded-[3.5rem] border-2 border-[#F4EBD0] shadow-xl hover:shadow-2xl transition-all text-left flex justify-between items-center group overflow-hidden"
              >
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-1.5 h-6 gold-gradient rounded-full"></div>
                    <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.4em]">Inscription</span>
                  </div>
                  <h2 className="text-4xl font-serif text-[#4A4031] mb-2 italic font-bold">Document Your Light</h2>
                  <p className="text-[#9A7B4F] text-sm font-medium italic">What did you honor today?</p>
                </div>
                <div className="w-20 h-20 rounded-[1.5rem] gold-gradient text-white flex items-center justify-center group-hover:scale-105 transition-all shadow-xl ring-8 ring-[#F4EBD0]">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
                </div>
              </button>
            ) : (
              <div className="bg-white p-12 rounded-[3.5rem] shadow-2xl border-2 border-[#C5A059]/20 animate-fade-in">
                <div className="flex justify-between items-center mb-10">
                  <h2 className="text-3xl font-serif text-[#4A4031] font-bold italic">The Daily Inscription</h2>
                  <button onClick={() => setShowCheckInForm(false)} className="text-[#C5A059]">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                  </button>
                </div>
                
                <form onSubmit={handleCheckIn} className="space-y-12">
                  <div className="space-y-6">
                    <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.3em] pl-1">What was the quality of your spirit?</label>
                    <div className="flex flex-wrap gap-4">
                      {MOODS.map(m => (
                        <button
                          key={m.label}
                          type="button"
                          onClick={() => setCheckInMood(m.label)}
                          className={`flex items-center gap-3 px-6 py-4 rounded-2xl border-2 transition-all ${checkInMood === m.label ? 'gold-gradient text-white border-transparent shadow-lg scale-105' : 'border-[#F4EBD0] bg-[#FCF9F2] text-[#9A7B4F]'}`}
                        >
                          <span className="text-2xl">{m.emoji}</span>
                          <span className="text-[10px] font-bold uppercase tracking-widest">{m.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.3em] pl-1">Which pillars were honored today?</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {goals.filter(g => g.status === 'active').map(g => (
                        <div key={g.goalId} className={`p-6 rounded-3xl border-2 transition-all ${(currentGoalLogs[g.goalId] || 0) > 0 ? 'border-[#C5A059] bg-[#FCF9F2]' : 'border-[#F4EBD0] bg-white'}`}>
                          <div className="flex justify-between items-center mb-4">
                            <span className="text-sm font-serif font-bold text-[#4A4031]">{g.title}</span>
                            <span className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">Planned: {g.durationMinutes}m</span>
                          </div>
                          <div className="flex items-center gap-4">
                            <input 
                              type="range" 
                              min="0" 
                              max={Math.max(g.durationMinutes * 2, 60)} 
                              step="5"
                              value={currentGoalLogs[g.goalId] || 0}
                              onChange={(e) => setCurrentGoalLogs({...currentGoalLogs, [g.goalId]: parseInt(e.target.value)})}
                              className="flex-grow h-2 bg-[#F4EBD0] rounded-lg appearance-none cursor-pointer accent-[#C5A059]"
                            />
                            <span className="w-12 text-center text-xs font-bold text-[#9A7B4F]">{currentGoalLogs[g.goalId] || 0}m</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.3em] pl-1">Reflect upon your movement</label>
                    <textarea 
                      value={checkInReflection}
                      onChange={(e) => setCheckInReflection(e.target.value)}
                      placeholder="Where did you find presence? What felt true today?"
                      className="w-full h-40 p-8 border-2 border-[#F4EBD0] bg-[#FCF9F2] rounded-3xl text-lg italic leading-relaxed focus:bg-white focus:border-[#C5A059] outline-none"
                      required
                    />
                  </div>

                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-6 gold-gradient text-white rounded-3xl shadow-xl font-bold uppercase tracking-[0.4em] text-xs disabled:opacity-50"
                  >
                    {isSubmitting ? 'Weaving...' : 'Seal Inscription'}
                  </button>
                </form>
              </div>
            )}

            {/* Archive View */}
            <div className="space-y-8">
              <h3 className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.5em] pl-4 border-l-4 border-[#C5A059]">The Thread of Presence</h3>
              {checkIns.map(ci => (
                <div key={ci.checkInId} className="bg-white p-10 rounded-[3rem] shadow-lg border border-[#F4EBD0]">
                  <div className="flex flex-col md:flex-row gap-8 items-start">
                    <div className="flex flex-col items-center gap-2 min-w-[70px]">
                      <div className="w-16 h-16 bg-[#FCF9F2] rounded-2xl border-2 border-[#F4EBD0] flex items-center justify-center text-3xl">
                        {MOODS.find(m => m.label === ci.mood)?.emoji || '✨'}
                      </div>
                      <span className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">{ci.mood}</span>
                    </div>
                    <div className="flex-grow space-y-6">
                      <div className="flex justify-between items-center">
                         <span className="text-xs font-bold text-[#9A7B4F] uppercase tracking-widest">{new Date(ci.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
                      </div>
                      <p className="text-xl text-[#4A4031] leading-relaxed italic font-serif">"{ci.reflection}"</p>
                      {ci.goalLogs.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {ci.goalLogs.map(log => {
                            const g = goals.find(x => x.goalId === log.goalId);
                            return g ? (
                              <span key={log.goalId} className="px-4 py-1.5 bg-[#F4EBD0]/30 text-[#C5A059] text-[9px] font-bold uppercase tracking-widest rounded-full border border-[#C5A059]/10">
                                {g.title}: {log.minutesSpent}m
                              </span>
                            ) : null;
                          })}
                        </div>
                      )}
                      {ci.aiResponse && (
                        <div className="p-6 bg-[#FCF9F2] rounded-3xl border-l-8 border-[#C5A059] italic text-sm text-[#9A7B4F] font-medium leading-relaxed">
                          {ci.aiResponse}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </main>
        </div>
      ) : (
        /* Weekly Summation View */
        <div className="max-w-4xl mx-auto space-y-12 animate-fade-in">
          <div className="bg-white p-10 md:p-14 rounded-[3.5rem] shadow-2xl border-2 border-[#F4EBD0] text-center relative overflow-hidden">
             <div className="absolute top-0 left-0 w-32 h-32 bg-[#F4EBD0]/20 rounded-br-full"></div>
             <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic mb-4">The Weekly Summation</h3>
             <p className="text-[#9A7B4F] text-sm italic max-w-lg mx-auto mb-10">
               "Evaluating our movement allows us to calibrate our intent for the season ahead."
             </p>
             
             <button 
                onClick={() => generateWeeklySummation(getCurrentWeek())}
                disabled={isEvaluating}
                className="px-10 py-5 gold-gradient text-white rounded-full shadow-xl font-bold uppercase tracking-[0.4em] text-xs hover:scale-105 transition-all disabled:opacity-50"
             >
               {isEvaluating ? 'Gathering Threads...' : `Evaluate Week ${getCurrentWeek()}`}
             </button>
          </div>

          <div className="space-y-10">
            {evaluations.length === 0 && !isEvaluating && (
              <div className="py-20 text-center opacity-40 border-4 border-dashed border-[#F4EBD0] rounded-[3rem]">
                <p className="text-[#C5A059] italic text-xl font-serif">No summations have been generated for this journey yet.</p>
              </div>
            )}

            {evaluations.map(ev => (
              <div key={ev.evaluationId} className="bg-white p-12 rounded-[3.5rem] shadow-xl border-2 border-[#F4EBD0] transition-all hover:shadow-2xl">
                <div className="flex flex-col md:flex-row justify-between items-start gap-10 mb-10">
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <span className="px-4 py-1.5 bg-[#FCF9F2] text-[#C5A059] text-[9px] font-bold uppercase tracking-[0.3em] rounded-full border border-[#F4EBD0]">
                        Week {ev.weekNumber}
                      </span>
                      <span className="text-[9px] text-[#9A7B4F] font-bold uppercase tracking-widest">{ev.startDate} — {ev.endDate}</span>
                    </div>
                    <h4 className="text-3xl font-serif text-[#4A4031] font-bold italic">Integrity Overview: {ev.overallConsistency}%</h4>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
                  {ev.goalStats.map(stat => (
                    <div key={stat.goalId} className="p-6 bg-[#FCF9F2] rounded-3xl border border-[#F4EBD0] group">
                      <div className="flex justify-between items-start mb-4">
                        <h5 className="text-sm font-bold text-[#4A4031]">{stat.title}</h5>
                        <span className="text-[10px] font-bold text-[#C5A059]">{stat.consistency}%</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-[#9A7B4F] font-bold uppercase tracking-widest">
                        <span>Planned: {stat.planned}</span>
                        <span className="text-[#C5A059]">Honored: {stat.honored}</span>
                      </div>
                      <div className="mt-4 h-1.5 w-full bg-white rounded-full overflow-hidden border border-[#F4EBD0]">
                        <div 
                          className="h-full gold-gradient transition-all duration-1000"
                          style={{ width: `${stat.consistency}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-[#FCF9F2] p-8 md:p-10 rounded-[3rem] border-l-8 border-[#C5A059] shadow-inner relative overflow-hidden">
                  <div className="absolute top-4 right-6 opacity-5">
                    <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
                  </div>
                  <h5 className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.4em] mb-6">The Oracle's Summation</h5>
                  <p className="text-lg text-[#4A4031] leading-relaxed italic font-medium relative z-10">
                    "{ev.aiSummary}"
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MemberDashboard;
