
import React, { useState, useEffect, useMemo } from 'react';
import { User, Goal, CheckIn, Cohort, GoalLog, GoalStatus, WeeklyEvaluation } from '../types';
import { StorageService } from '../services/storage';
import { GeminiService } from '../services/geminiService';
import { MOODS, DAYS } from '../constants';

interface MemberDashboardProps {
  user: User;
}

const MemberDashboard: React.FC<MemberDashboardProps> = ({ user }) => {
  const [localUser, setLocalUser] = useState<User>(user);
  const [activeArea, setActiveArea] = useState<'collective' | 'personal'>('personal');
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [evaluations, setEvaluations] = useState<WeeklyEvaluation[]>([]);
  const [activeTab, setActiveTab] = useState<'daily' | 'summation'>('daily');

  // Reminders & Notifications State
  const [notificationStatus, setNotificationStatus] = useState<NotificationPermission>('default');
  const [activeNudges, setActiveNudges] = useState<Record<string, string>>({});

  // Collective State
  const [collectiveOracleText, setCollectiveOracleText] = useState<string>('');
  const [isOracleLoading, setIsOracleLoading] = useState(false);

  // Goal Form State
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDays, setGoalDays] = useState<number[]>([1, 2, 3, 4, 5]); // Default weekdays
  const [goalDuration, setGoalDuration] = useState(30);
  const [goalReminderTime, setGoalReminderTime] = useState('09:00');

  // Check-In Form State
  const [focusedGoal, setFocusedGoal] = useState<Goal | null>(null);
  const [checkInMood, setCheckInMood] = useState('Calm');
  const [checkInReflection, setCheckInReflection] = useState('');
  const [checkInMins, setCheckInMins] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Onboarding
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [onboardingGoal, setOnboardingGoal] = useState({
    title: '',
    daysOfWeek: [1, 2, 3, 4, 5],
    duration: 30,
    reflection: '',
    reminderTime: '09:00'
  });

  const [isEvaluating, setIsEvaluating] = useState(false);

  // Anonymized Aggregates (Privacy Guarded)
  const aggregates = useMemo(() => {
    if (!localUser.cohortId) return null;
    return StorageService.getCohortAggregates(localUser.cohortId);
  }, [localUser.cohortId, checkIns, evaluations]);

  useEffect(() => {
    if (!localUser.cohortId) return;

    // Strict user-scoped data fetching
    setGoals(StorageService.getGoals(localUser.userId, localUser.cohortId));
    const allCheckIns = StorageService.getCheckIns(localUser.userId, localUser.cohortId);
    setCheckIns(allCheckIns.reverse());
    setEvaluations(StorageService.getEvaluations(localUser.userId, localUser.cohortId).reverse());

    const cohorts = StorageService.getCohorts();
    const userCohort = cohorts.find(c => c.cohortId === localUser.cohortId);
    if (userCohort) setCohort(userCohort);

    if ("Notification" in window) {
      setNotificationStatus(Notification.permission);
    }
  }, [localUser.userId, localUser.cohortId]);

  // Oracle effect
  useEffect(() => {
    if (activeArea === 'collective' && !collectiveOracleText && aggregates) {
      loadCollectiveOracle();
    }
  }, [activeArea, aggregates]);

  // Periodic Reminder Check
  useEffect(() => {
    const checkReminders = async () => {
      const now = new Date();
      const currentHHmm = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      const todayStr = now.toISOString().split('T')[0];
      const todayDay = now.getDay();

      for (const goal of goals) {
        if (goal.status !== 'active' || !goal.reminderTime) continue;
        if (!goal.daysOfWeek.includes(todayDay)) continue;

        const alreadyHonored = checkIns.some(ci => ci.date === todayStr && ci.goalLogs.some(log => log.goalId === goal.goalId));
        if (!alreadyHonored && goal.reminderTime === currentHHmm && !activeNudges[goal.goalId]) {
          const nudgeText = await GeminiService.generateNudgeText(goal.title);
          setActiveNudges(prev => ({ ...prev, [goal.goalId]: nudgeText }));
          if (notificationStatus === 'granted') {
            new Notification("I.M.A.G.E. Invitation", { body: nudgeText, icon: '/favicon.ico' });
          }
        }
      }
    };
    const interval = setInterval(checkReminders, 60000);
    return () => clearInterval(interval);
  }, [goals, checkIns, notificationStatus, activeNudges]);

  const requestNotificationPermission = () => {
    if ("Notification" in window) {
      Notification.requestPermission().then(permission => {
        setNotificationStatus(permission);
      });
    }
  };

  const toggleOnboardingDay = (day: number) => {
    setOnboardingGoal(prev => {
      const newDays = prev.daysOfWeek.includes(day)
        ? prev.daysOfWeek.filter(d => d !== day)
        : [...prev.daysOfWeek, day].sort();
      return { ...prev, daysOfWeek: newDays };
    });
  };

  const toggleGoalDay = (day: number) => {
    setGoalDays(prev => {
      const newDays = prev.includes(day)
        ? prev.filter(d => d !== day)
        : [...prev, day].sort();
      return newDays;
    });
  };

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardingGoal.title.trim() || onboardingGoal.daysOfWeek.length === 0 || !localUser.cohortId) return;

    const firstGoal: Goal = {
      goalId: Date.now().toString(),
      userId: localUser.userId,
      cohortId: localUser.cohortId,
      title: onboardingGoal.title,
      description: onboardingGoal.reflection,
      category: 'Initial',
      frequency: onboardingGoal.daysOfWeek.length,
      daysOfWeek: onboardingGoal.daysOfWeek,
      durationMinutes: onboardingGoal.duration,
      reminderTime: onboardingGoal.reminderTime,
      startDate: Date.now(),
      endDate: Date.now() + (90 * 24 * 60 * 60 * 1000),
      status: 'active',
      createdAt: Date.now(),
    };

    const updatedUser: User = { ...localUser, onboardingCompleted: true };
    StorageService.saveUser(updatedUser);
    StorageService.addGoal(firstGoal);
    setLocalUser(updatedUser);
    setGoals([firstGoal]);
  };

  const handleEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setGoalTitle(goal.title);
    setGoalDays(goal.daysOfWeek);
    setGoalDuration(goal.durationMinutes);
    setGoalReminderTime(goal.reminderTime || '09:00');
    setShowGoalForm(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim() || goalDays.length === 0 || !localUser.cohortId) return;
    
    const goal: Goal = {
      goalId: editingGoal?.goalId || Date.now().toString(),
      userId: localUser.userId,
      cohortId: localUser.cohortId,
      title: goalTitle,
      description: editingGoal?.description || '',
      category: editingGoal?.category || 'User',
      frequency: goalDays.length,
      daysOfWeek: goalDays,
      durationMinutes: goalDuration,
      reminderTime: goalReminderTime,
      startDate: editingGoal?.startDate || Date.now(),
      endDate: editingGoal?.endDate || Date.now() + (90 * 24 * 60 * 60 * 1000),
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
    setShowGoalForm(false);
    setEditingGoal(null);
  };

  const handleQuickHonoring = async (goal: Goal) => {
    if (isSubmitting || !localUser.cohortId) return;
    
    const todayStr = new Date().toISOString().split('T')[0];
    const alreadyHonored = getGoalStatusForToday(goal.goalId);
    
    if (alreadyHonored) return; 

    setIsSubmitting(true);
    const checkIn: CheckIn = {
      checkInId: Date.now().toString(),
      userId: localUser.userId,
      cohortId: localUser.cohortId,
      date: todayStr,
      mood: 'Calm',
      reflection: `Honored ${goal.title}.`,
      goalLogs: [{ goalId: goal.goalId, minutesSpent: goal.durationMinutes }],
      aiResponse: "A simple moment of presence, honored."
    };

    StorageService.saveCheckIn(checkIn);
    // Refresh local state by re-fetching check-ins
    const updatedCheckIns = StorageService.getCheckIns(localUser.userId, localUser.cohortId);
    setCheckIns(updatedCheckIns.reverse());
    
    const updatedNudges = { ...activeNudges };
    delete updatedNudges[goal.goalId];
    setActiveNudges(updatedNudges);
    setIsSubmitting(false);
  };

  const handleIndividualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedGoal || !localUser.cohortId) return;

    setIsSubmitting(true);
    const dateStr = new Date().toISOString().split('T')[0];
    const goalLogs: GoalLog[] = [{ goalId: focusedGoal.goalId, minutesSpent: checkInMins || focusedGoal.durationMinutes }];

    const aiResponse = await GeminiService.generateReflection(
      checkInReflection || "Honored this pillar today.", 
      checkInMood, 
      [focusedGoal.goalId], 
      1
    );

    const checkIn: CheckIn = {
      checkInId: Date.now().toString(),
      userId: localUser.userId,
      cohortId: localUser.cohortId,
      date: dateStr,
      mood: checkInMood,
      reflection: checkInReflection || `Honored ${focusedGoal.title}.`,
      goalLogs: goalLogs,
      aiResponse
    };

    StorageService.saveCheckIn(checkIn);
    const updatedCheckIns = StorageService.getCheckIns(localUser.userId, localUser.cohortId);
    setCheckIns(updatedCheckIns.reverse());
    
    const updatedNudges = { ...activeNudges };
    delete updatedNudges[focusedGoal.goalId];
    setActiveNudges(updatedNudges);

    setFocusedGoal(null);
    setCheckInReflection('');
    setCheckInMins(0);
    setIsSubmitting(false);
  };

  const loadCollectiveOracle = async () => {
    if (!aggregates) return;
    setIsOracleLoading(true);
    const text = await GeminiService.generateCollectiveReflections(aggregates);
    setCollectiveOracleText(text);
    setIsOracleLoading(false);
  };

  const generateWeeklySummation = async (weekNum: number) => {
    if (!cohort || !localUser.cohortId) return;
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
        planned: goal.daysOfWeek.length,
        honored: honoredDays,
        consistency: Math.min(100, Math.round((honoredDays / goal.daysOfWeek.length) * 100))
      };
    });

    const overallConsistency = goalStats.length > 0 ? Math.round(goalStats.reduce((acc, curr) => acc + curr.consistency, 0) / goalStats.length) : 0;
    const aiSummary = await GeminiService.generateWeeklySummary({ weekNumber: weekNum, goalStats, reflections: weekCheckIns.map(ci => ci.reflection), overallConsistency });

    const newEval: WeeklyEvaluation = { evaluationId: Date.now().toString(), userId: localUser.userId, cohortId: localUser.cohortId, weekNumber: weekNum, startDate: startOfWeek.toISOString().split('T')[0], endDate: endOfWeek.toISOString().split('T')[0], goalStats, overallConsistency, aiSummary, createdAt: Date.now() };
    StorageService.saveEvaluation(newEval);
    setEvaluations(StorageService.getEvaluations(localUser.userId, localUser.cohortId).reverse());
    setIsEvaluating(false);
    setActiveTab('summation');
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
      presence.push({ day: DAYS[i].label, active: hasEntry, isToday: i === currentDay });
    }
    return presence;
  };

  const getGoalStatusForToday = (goalId: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    return checkIns.find(ci => ci.date === todayStr && ci.goalLogs.some(log => log.goalId === goalId && log.minutesSpent > 0));
  };

  const isGoalScheduledForToday = (goal: Goal) => {
    const today = new Date().getDay();
    return goal.daysOfWeek.includes(today);
  };

  const openReflectionModal = (goal: Goal, existingCheckIn?: CheckIn) => {
    setFocusedGoal(goal);
    if (existingCheckIn) {
      setCheckInMood(existingCheckIn.mood);
      setCheckInReflection(existingCheckIn.reflection);
      setCheckInMins(existingCheckIn.goalLogs[0]?.minutesSpent || goal.durationMinutes);
    } else {
      setCheckInMood('Calm');
      setCheckInReflection('');
      setCheckInMins(goal.durationMinutes);
    }
  };

  if (!localUser.onboardingCompleted) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center py-12 px-4 animate-fade-in">
        <div className="w-full max-w-2xl bg-white p-12 md:p-20 rounded-[4rem] shadow-2xl border-2 border-[#F4EBD0] relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#F4EBD0]/20 rounded-bl-full -z-0"></div>
          <div className="relative z-10">
            {onboardingStep === 1 && (
              <div className="text-center space-y-10 animate-fade-in">
                <div className="w-24 h-24 bg-[#FCF9F2] rounded-[2rem] mx-auto flex items-center justify-center shadow-inner border border-[#F4EBD0]">
                  <svg className="w-12 h-12 text-[#C5A059]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
                </div>
                <div className="space-y-4">
                  <h2 className="text-4xl font-serif text-[#4A4031] font-bold italic">The First Intention</h2>
                  <p className="text-[#9A7B4F] text-lg font-serif italic max-w-lg mx-auto leading-relaxed">
                    "Before joining the collective journey, you must establish your first Pillar. What is the one movement you wish to honor in this season?"
                  </p>
                </div>
                <button onClick={() => setOnboardingStep(2)} className="px-12 py-5 gold-gradient text-white rounded-full shadow-xl hover:scale-105 transition-all font-bold uppercase tracking-widest text-[11px]">Begin Setup</button>
              </div>
            )}
            {onboardingStep === 2 && (
              <div className="space-y-10 animate-fade-in">
                <div className="space-y-2">
                   <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic">Your Practice</h3>
                   <p className="text-[10px] text-[#C5A059] uppercase tracking-[0.3em] font-bold">What will you work on?</p>
                </div>
                <div className="space-y-8">
                  <div>
                    <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-3">Goal Title</label>
                    <input type="text" value={onboardingGoal.title} onChange={(e) => setOnboardingGoal({...onboardingGoal, title: e.target.value})} placeholder="e.g. Daily Reflection" className="w-full px-6 py-5 border-2 border-[#F4EBD0] bg-[#FCF9F2] rounded-3xl focus:border-[#C5A059] outline-none font-serif italic text-xl" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest mb-3">Daily Invitation Time</label>
                    <input type="time" value={onboardingGoal.reminderTime} onChange={(e) => setOnboardingGoal({...onboardingGoal, reminderTime: e.target.value})} className="w-full px-6 py-5 border-2 border-[#F4EBD0] bg-[#FCF9F2] rounded-3xl focus:border-[#C5A059] outline-none font-serif italic text-xl" />
                  </div>
                </div>
                <div className="flex gap-4">
                  <button disabled={!onboardingGoal.title.trim()} onClick={() => setOnboardingStep(3)} className="flex-grow py-5 gold-gradient text-white rounded-2xl shadow-xl hover:scale-105 transition-all font-bold uppercase tracking-widest text-[10px] disabled:opacity-30">Next Movement</button>
                </div>
              </div>
            )}
            {onboardingStep === 3 && (
              <div className="space-y-10 animate-fade-in">
                <div className="space-y-2">
                   <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic">The Rhythm</h3>
                   <p className="text-[10px] text-[#C5A059] uppercase tracking-[0.3em] font-bold">Defining the pace</p>
                </div>
                <div className="space-y-12">
                  <div className="space-y-6">
                    <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest">Select Days</label>
                    <div className="flex justify-between items-center gap-2">
                      {DAYS.map((day) => (
                        <button 
                          key={day.value}
                          onClick={() => toggleOnboardingDay(day.value)}
                          className={`w-12 h-12 rounded-full border-2 transition-all font-bold text-[10px] flex items-center justify-center ${onboardingGoal.daysOfWeek.includes(day.value) ? 'gold-gradient text-white border-transparent shadow-lg' : 'border-[#F4EBD0] text-[#9A7B4F] hover:border-[#C5A059]/40'}`}
                        >
                          {day.label}
                        </button>
                      ))}
                    </div>
                  </div>

                   <div className="space-y-6">
                      <div className="flex justify-between items-center">
                        <label className="block text-[10px] font-bold text-[#C5A059] uppercase tracking-widest">Minutes per session</label>
                        <span className="text-2xl font-serif font-bold text-[#4A4031]">{onboardingGoal.duration}m</span>
                      </div>
                      <input type="range" min="5" max="180" step="5" value={onboardingGoal.duration} onChange={(e) => setOnboardingGoal({...onboardingGoal, duration: parseInt(e.target.value)})} className="w-full h-2 bg-[#F4EBD0] rounded-lg appearance-none cursor-pointer accent-[#C5A059]" />
                   </div>
                </div>
                <div className="flex gap-4 pt-6">
                  <button onClick={() => setOnboardingStep(2)} className="px-8 py-5 bg-[#FCF9F2] text-[#9A7B4F] border-2 border-[#F4EBD0] rounded-2xl font-bold uppercase tracking-widest text-[10px]">Back</button>
                  <button disabled={onboardingGoal.daysOfWeek.length === 0} onClick={() => setOnboardingStep(4)} className="flex-grow py-5 gold-gradient text-white rounded-2xl shadow-xl hover:scale-105 transition-all font-bold uppercase tracking-widest text-[10px] disabled:opacity-30">Finalize Pattern</button>
                </div>
              </div>
            )}
            {onboardingStep === 4 && (
              <div className="space-y-12 animate-fade-in text-center">
                <div className="space-y-4">
                  <h3 className="text-4xl font-serif text-[#4A4031] font-bold italic">The Seal</h3>
                  <p className="text-[#9A7B4F] text-lg font-serif italic max-w-lg mx-auto leading-relaxed">"This pattern will be your anchor for the season ahead."</p>
                </div>
                <div className="bg-[#FCF9F2] p-10 rounded-[3rem] border-2 border-[#C5A059]/20 shadow-inner inline-block w-full text-left">
                   <h4 className="text-2xl font-serif text-[#4A4031] font-bold mb-4">"{onboardingGoal.title}"</h4>
                   <p className="text-[10px] text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-4">
                     Days: {onboardingGoal.daysOfWeek.map(d => DAYS[d].full).join(', ')}
                   </p>
                   <p className="text-[10px] text-[#C5A059] font-bold uppercase tracking-[0.4em]">Daily Invitation: {onboardingGoal.reminderTime}</p>
                </div>
                <button onClick={handleCompleteOnboarding} className="w-full py-6 gold-gradient text-white rounded-[2rem] shadow-xl hover:scale-105 transition-all font-bold uppercase tracking-[0.5em] text-[12px]">Seal My Intent</button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12 animate-fade-in pb-24 relative min-h-[80vh]">
      {/* Primary Sanctuary Switcher */}
      <div className="flex justify-center sticky top-4 z-50">
        <div className="bg-white/80 backdrop-blur-xl p-2 rounded-[2rem] border-2 border-[#F4EBD0] shadow-2xl flex items-center gap-3">
          <button 
            onClick={() => setActiveArea('personal')} 
            className={`flex items-center gap-3 px-8 py-4 rounded-[1.5rem] transition-all duration-500 group ${activeArea === 'personal' ? 'gold-gradient text-white shadow-lg' : 'text-[#9A7B4F] hover:bg-[#FCF9F2]'}`}
          >
            <svg className={`w-5 h-5 transition-transform duration-500 ${activeArea === 'personal' ? 'scale-110' : 'group-hover:rotate-12'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-[10px] font-bold uppercase tracking-[0.3em]">The Personal Garden</span>
          </button>
          
          <div className="w-px h-8 bg-[#F4EBD0]"></div>

          <button 
            onClick={() => setActiveArea('collective')} 
            className={`flex items-center gap-3 px-8 py-4 rounded-[1.5rem] transition-all duration-500 group ${activeArea === 'collective' ? 'gold-gradient text-white shadow-lg' : 'text-[#9A7B4F] hover:bg-[#FCF9F2]'}`}
          >
            <svg className={`w-5 h-5 transition-transform duration-500 ${activeArea === 'collective' ? 'scale-110' : 'group-hover:rotate-12'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <span className="text-[10px] font-bold uppercase tracking-[0.3em]">The Collective Mirror</span>
          </button>
        </div>
      </div>

      {activeArea === 'collective' ? (
        <div className="space-y-16 animate-fade-in py-10">
          <section className="bg-white p-12 md:p-20 rounded-[4rem] shadow-2xl border-2 border-[#C5A059]/10 relative overflow-hidden text-center">
            <div className="absolute top-0 left-0 w-full h-2 gold-gradient"></div>
            <h2 className="text-6xl font-serif text-[#4A4031] font-bold italic mb-8">Collective Pulse</h2>
            <p className="text-[#9A7B4F] text-xl font-serif italic leading-relaxed opacity-80 mb-16 max-w-2xl mx-auto">
              "When we honor our individual pillars, the shared architecture of the cohort strengthens."
            </p>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
              <div className="flex flex-col items-center">
                <div className="relative w-72 h-72 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="144" cy="144" r="120" fill="none" stroke="#F4EBD0" strokeWidth="16" />
                    <circle 
                      cx="144" cy="144" r="120" fill="none" stroke="url(#goldGradient)" 
                      strokeWidth="16" strokeDasharray={2 * Math.PI * 120} 
                      strokeDashoffset={2 * Math.PI * 120 * (1 - (aggregates?.averageIntegrity || 0) / 100)} 
                      strokeLinecap="round" 
                      className="transition-all duration-[2000ms] ease-out" 
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-6xl font-serif font-bold text-[#4A4031]">{aggregates?.averageIntegrity || 0}%</span>
                    <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.4em] mt-2">Shared Integrity</span>
                  </div>
                </div>
              </div>

              <div className="text-left space-y-12">
                <div className="p-10 bg-[#FCF9F2] rounded-[3.5rem] border-l-8 border-[#C5A059] shadow-inner relative group">
                  <div className="absolute top-4 right-8 opacity-10 group-hover:opacity-20 transition-opacity"><svg className="w-16 h-16" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg></div>
                  <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.5em] mb-6 inline-block">The Oracle's Echo</span>
                  {isOracleLoading ? (
                    <div className="space-y-3 animate-pulse">
                      <div className="h-4 bg-[#F4EBD0] w-full rounded"></div>
                      <div className="h-4 bg-[#F4EBD0] w-5/6 rounded"></div>
                      <div className="h-4 bg-[#F4EBD0] w-4/6 rounded"></div>
                    </div>
                  ) : (
                    <p className="text-2xl text-[#4A4031] leading-relaxed italic font-medium font-serif">"{collectiveOracleText || "The threads of our shared journey are still being woven."}"</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="p-8 bg-white rounded-[2.5rem] border-2 border-[#F4EBD0] text-center">
                    <p className="text-3xl font-serif font-bold text-[#4A4031] mb-1">{aggregates?.totalMinutes || 0}</p>
                    <p className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">Shared Minutes</p>
                  </div>
                  <div className="p-8 bg-white rounded-[2.5rem] border-2 border-[#F4EBD0] text-center">
                    <p className="text-3xl font-serif font-bold text-[#4A4031] mb-1">{aggregates?.activeMembersCount || 0}</p>
                    <p className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest">Seekers Present</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-16 animate-fade-in relative">
          {/* Subtle Private Watermark */}
          <div className="absolute -top-10 -right-10 opacity-[0.03] pointer-events-none select-none overflow-hidden">
            <span className="text-[25rem] font-serif italic text-[#C5A059] whitespace-nowrap">Sanctuary</span>
          </div>

          <section className="bg-white p-12 md:p-16 rounded-[4.5rem] shadow-2xl border-2 border-[#F4EBD0] relative overflow-hidden">
            <div className="relative z-10 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-16">
              <div className="space-y-6">
                <h2 className="text-6xl font-serif text-[#4A4031] font-bold tracking-tight italic">Private Garden</h2>
                <p className="text-[#9A7B4F] text-xl font-serif italic max-w-xl opacity-80 leading-relaxed">
                  "This space is strictly for you. No Steward, cohort member, or observer can view these reflections."
                </p>
              </div>
              
              <div className="bg-[#FCF9F2] p-10 rounded-[3rem] border-2 border-[#F4EBD0] shadow-inner min-w-[380px] text-center">
                <h4 className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.4em] mb-8">Seven Day Presence</h4>
                <div className="flex justify-between items-center gap-5">
                  {getWeeklyPresence().map((day, idx) => (
                    <div key={idx} className="flex flex-col items-center gap-4">
                      <div className={`w-12 h-12 rounded-full border-2 transition-all duration-1000 flex items-center justify-center ${day.active ? 'gold-gradient border-transparent shadow-xl scale-110' : 'border-[#F4EBD0] bg-white'} ${day.isToday ? 'ring-8 ring-[#F4EBD0]/50' : ''}`}>
                        {day.active && <div className="w-2.5 h-2.5 bg-white rounded-full animate-pulse"></div>}
                      </div>
                      <span className={`text-[10px] font-bold ${day.isToday ? 'text-[#C5A059]' : 'text-[#9A7B4F]/40'}`}>{day.day}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Internal Dashboard Tabs */}
          <div className="flex justify-center gap-20 border-b-2 border-[#F4EBD0] pb-6">
            <button 
              onClick={() => setActiveTab('daily')} 
              className={`group flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.5em] pb-2 transition-all relative ${activeTab === 'daily' ? 'text-[#C5A059]' : 'text-[#9A7B4F] opacity-50'}`}
            >
              <svg className={`w-4 h-4 transition-transform ${activeTab === 'daily' ? 'scale-110' : 'group-hover:translate-y-[-2px]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 9H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
              The Garden Rhythm
              {activeTab === 'daily' && <div className="absolute bottom-[-8px] left-0 w-full h-1 gold-gradient rounded-full"></div>}
            </button>
            <button 
              onClick={() => setActiveTab('summation')} 
              className={`group flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.5em] pb-2 transition-all relative ${activeTab === 'summation' ? 'text-[#C5A059]' : 'text-[#9A7B4F] opacity-50'}`}
            >
              <svg className={`w-4 h-4 transition-transform ${activeTab === 'summation' ? 'scale-110' : 'group-hover:translate-y-[-2px]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
              Library of Mirrors
              {activeTab === 'summation' && <div className="absolute bottom-[-8px] left-0 w-full h-1 gold-gradient rounded-full"></div>}
            </button>
          </div>

          {activeTab === 'daily' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
              <aside className="lg:col-span-4 space-y-10">
                <div className="bg-white p-12 rounded-[3.5rem] shadow-xl border-2 border-[#F4EBD0]">
                  <div className="flex justify-between items-center mb-12">
                    <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic">The Pillars</h3>
                    <button 
                      onClick={() => {
                        setEditingGoal(null);
                        setGoalTitle('');
                        setGoalDays([1, 2, 3, 4, 5]);
                        setGoalDuration(30);
                        setShowGoalForm(true);
                      }} 
                      className="w-12 h-12 rounded-2xl gold-gradient text-white flex items-center justify-center shadow-xl hover:rotate-90 hover:scale-110 transition-all duration-500"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                    </button>
                  </div>
                  
                  <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-4 custom-scrollbar">
                    {showGoalForm && (
                      <form onSubmit={handleSaveGoal} className="p-8 bg-[#FCF9F2] rounded-[2.5rem] border-2 border-[#C5A059]/30 space-y-6 animate-fade-in mb-10 shadow-inner">
                        <div className="space-y-2">
                          <label className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest pl-1">Title of Intent</label>
                          <input type="text" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} className="w-full px-5 py-4 rounded-2xl border-2 border-[#F4EBD0] italic text-sm outline-none focus:border-[#C5A059]" placeholder="e.g. Morning Prayer" required />
                        </div>
                        
                        <div className="space-y-4">
                          <label className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest pl-1">Weekly Rhythm</label>
                          <div className="flex justify-between items-center gap-1">
                            {DAYS.map((day) => (
                              <button 
                                key={day.value}
                                type="button"
                                onClick={() => toggleGoalDay(day.value)}
                                className={`w-8 h-8 rounded-full border-2 transition-all text-[8px] font-bold flex items-center justify-center ${goalDays.includes(day.value) ? 'gold-gradient text-white border-transparent shadow-md' : 'border-[#F4EBD0] text-[#9A7B4F]'}`}
                              >
                                {day.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest pl-1">Minutes</label>
                            <input type="number" step="5" value={goalDuration} onChange={(e) => setGoalDuration(parseInt(e.target.value))} className="w-full px-5 py-4 rounded-2xl border-2 border-[#F4EBD0] text-sm" />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest pl-1">Nudge Time</label>
                            <input type="time" value={goalReminderTime} onChange={(e) => setGoalReminderTime(e.target.value)} className="w-full px-5 py-4 rounded-2xl border-2 border-[#F4EBD0] text-sm" />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setShowGoalForm(false)} className="flex-1 py-4 bg-white text-[#9A7B4F] border-2 border-[#F4EBD0] text-[10px] font-bold uppercase rounded-2xl tracking-[0.2em]">Cancel</button>
                          <button type="submit" className="flex-[2] py-4 gold-gradient text-white text-[10px] font-bold uppercase rounded-2xl tracking-[0.3em] shadow-lg">Confirm Pillar</button>
                        </div>
                      </form>
                    )}
                    
                    {goals.map(goal => (
                      <div 
                        key={goal.goalId} 
                        onClick={() => handleEditGoal(goal)}
                        className="group p-8 rounded-[2.5rem] border-2 transition-all duration-500 relative overflow-hidden bg-white border-[#F4EBD0] hover:border-[#C5A059] hover:shadow-lg cursor-pointer"
                      >
                        <div className="flex justify-between items-start mb-4">
                          <h4 className="text-xl font-serif font-bold text-[#4A4031]">{goal.title}</h4>
                        </div>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {DAYS.map(day => (
                            <span 
                              key={day.value} 
                              className={`text-[8px] font-bold w-6 h-6 flex items-center justify-center rounded-full border ${goal.daysOfWeek.includes(day.value) ? 'bg-[#FCF9F2] text-[#C5A059] border-[#C5A059]/40' : 'text-[#9A7B4F]/30 border-transparent'}`}
                            >
                              {day.label}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-[9px] font-bold text-[#C5A059] uppercase tracking-widest bg-[#FCF9F2] px-3 py-1 rounded-full border border-[#F4EBD0]">{goal.daysOfWeek.length} Invitations Weekly</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-12 p-10 bg-[#FCF9F2] rounded-[3rem] border-2 border-dashed border-[#F4EBD0] text-center group hover:border-[#C5A059]/50 transition-colors">
                    <p className="text-[10px] text-[#9A7B4F] font-bold uppercase tracking-[0.3em] mb-6 leading-relaxed">Is the week's movement <br/> complete?</p>
                    <button 
                      onClick={() => generateWeeklySummation(getCurrentWeek())} 
                      disabled={isEvaluating} 
                      className="px-10 py-4 gold-gradient text-white rounded-full text-[10px] font-bold uppercase tracking-[0.4em] shadow-xl disabled:opacity-50 hover:scale-105 transition-all"
                    >
                      {isEvaluating ? 'Gathering...' : 'Gather Threads'}
                    </button>
                  </div>
                </div>
              </aside>

              <main className="lg:col-span-8 space-y-12">
                <div className="bg-white p-12 md:p-16 rounded-[4rem] border-2 border-[#F4EBD0] shadow-2xl relative">
                  <div className="flex items-center justify-between mb-12">
                    <div className="flex items-center gap-5">
                      <div className="w-2 h-8 gold-gradient rounded-full"></div>
                      <h3 className="text-3xl font-serif text-[#4A4031] font-bold italic">Today's Presence</h3>
                    </div>
                    <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.4em]">{DAYS[new Date().getDay()].full}</span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {goals.filter(g => g.status === 'active' && isGoalScheduledForToday(g)).map(goal => {
                      const todayCheckIn = getGoalStatusForToday(goal.goalId);
                      return (
                        <div key={goal.goalId} className={`p-10 rounded-[4rem] border-2 transition-all duration-1000 relative overflow-hidden group ${todayCheckIn ? 'border-[#C5A059] bg-[#FCF9F2] shadow-inner' : 'border-[#F4EBD0] bg-white hover:border-[#C5A059]/30'}`}>
                          <div className="flex justify-between items-start gap-4">
                            <div className="flex-grow">
                              <h4 className="text-2xl font-serif font-bold text-[#4A4031] italic group-hover:text-[#C5A059] transition-colors mb-2">{goal.title}</h4>
                              <p className="text-[10px] text-[#9A7B4F] font-bold uppercase tracking-widest">
                                {todayCheckIn ? "Movement Inscribed" : `${goal.durationMinutes}m Invitation`}
                              </p>
                            </div>
                            
                            {/* Checklist System: Locked once checked */}
                            <button 
                              onClick={() => !todayCheckIn && handleQuickHonoring(goal)}
                              disabled={isSubmitting}
                              className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-all duration-500 flex-shrink-0 ${todayCheckIn ? 'gold-gradient border-transparent shadow-lg text-white cursor-default' : 'border-[#F4EBD0] hover:border-[#C5A059] hover:shadow-md cursor-pointer'}`}
                              aria-label={todayCheckIn ? "Presence Confirmed" : "Quickly Inscribe Presence"}
                            >
                              {todayCheckIn ? (
                                <svg className="w-8 h-8 animate-fade-in" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>
                              ) : (
                                <div className="w-3 h-3 rounded-full bg-[#F4EBD0] group-hover:bg-[#C5A059]/40 transition-colors"></div>
                              )}
                            </button>
                          </div>
                          
                          <div className="mt-8 pt-8 border-t border-[#F4EBD0]">
                            {todayCheckIn ? (
                              <div className="space-y-4">
                                <p className="text-sm text-[#9A7B4F] font-serif italic leading-relaxed line-clamp-2">"{todayCheckIn.reflection}"</p>
                                <div className="flex justify-between items-center">
                                  <div className="flex gap-2 text-[8px] font-bold text-[#C5A059] uppercase tracking-widest">
                                    <span>{todayCheckIn.mood} Presence</span>
                                  </div>
                                  <button 
                                    onClick={() => openReflectionModal(goal, todayCheckIn)}
                                    className="text-[8px] font-bold text-[#9A7B4F] hover:text-[#C5A059] uppercase tracking-widest transition-colors flex items-center gap-1"
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
                                    Deepen Insight
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex justify-between items-center">
                                <button 
                                  onClick={() => openReflectionModal(goal)} 
                                  className="text-[#C5A059] text-[9px] font-bold uppercase tracking-[0.4em] hover:tracking-[0.5em] transition-all flex items-center gap-2"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                                  Add Reflection
                                </button>
                                <span className="text-[8px] font-bold text-[#9A7B4F]/40 uppercase tracking-widest">Awaiting presence</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {goals.filter(g => g.status === 'active' && isGoalScheduledForToday(g)).length === 0 && (
                      <div className="col-span-full py-16 text-center">
                         <p className="text-lg text-[#9A7B4F] italic font-serif">"There are no scheduled movements for today. A season for rest is also a path toward growth."</p>
                      </div>
                    )}
                  </div>
                </div>
              </main>
            </div>
          ) : (
            <div className="max-w-5xl mx-auto space-y-16 animate-fade-in relative z-10 pb-20">
              <div className="bg-white p-12 rounded-[4rem] border-2 border-[#F4EBD0] shadow-2xl text-center relative">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-1 gold-gradient"></div>
                <h3 className="text-4xl font-serif text-[#4A4031] font-bold italic mb-6">Library of Mirrors</h3>
                <p className="text-[#9A7B4F] text-lg italic max-w-xl mx-auto opacity-70 leading-relaxed">
                  "Each summation is a point of reflection in your eternal garden. Revisit them to find patterns in your seasons."
                </p>
              </div>

              {evaluations.length === 0 && (
                <div className="py-32 text-center opacity-30 border-4 border-dashed border-[#F4EBD0] rounded-[5rem] bg-white/40">
                  <svg className="w-20 h-20 mx-auto text-[#C5A059] mb-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                  <p className="text-[#C5A059] italic text-3xl font-serif">Your threads have not yet been gathered.</p>
                </div>
              )}

              <div className="space-y-20">
                {evaluations.map(ev => (
                  <div key={ev.evaluationId} className="bg-white p-12 md:p-20 rounded-[5rem] shadow-2xl border-2 border-[#F4EBD0] transition-all hover:border-[#C5A059]/40 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-48 h-48 bg-[#F4EBD0]/10 rounded-bl-[10rem] transition-all duration-1000 group-hover:scale-110"></div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-start gap-20 mb-20">
                      <div className="space-y-10 max-w-xl">
                        <div className="flex items-center gap-6">
                          <span className="px-6 py-2.5 bg-[#FCF9F2] text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.5em] rounded-full border-2 border-[#F4EBD0]">Week {ev.weekNumber} Reflection</span>
                        </div>
                        <h4 className="text-5xl font-serif text-[#4A4031] font-bold italic leading-tight">Your Seasonal integrity</h4>
                        <div className="flex items-center gap-10">
                           <div className="relative w-32 h-32">
                             <svg className="w-full h-full transform -rotate-90">
                               <circle cx="64" cy="64" r="56" fill="none" stroke="#F4EBD0" strokeWidth="10" />
                               <circle 
                                 cx="64" cy="64" r="56" fill="none" stroke="url(#goldGradient)" 
                                 strokeWidth="10" strokeDasharray={2 * Math.PI * 56} 
                                 strokeDashoffset={2 * Math.PI * 56 * (1 - ev.overallConsistency / 100)} 
                                 strokeLinecap="round" 
                               />
                             </svg>
                             <div className="absolute inset-0 flex items-center justify-center text-3xl font-serif font-bold text-[#4A4031]">{ev.overallConsistency}%</div>
                           </div>
                           <p className="text-[11px] text-[#9A7B4F] uppercase tracking-[0.2em] font-bold leading-relaxed">
                             Consistency Pulse <br/> based on shared intent
                           </p>
                        </div>
                      </div>

                      <div className="flex-grow grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                        {ev.goalStats.map(stat => (
                          <div key={stat.goalId} className="p-10 bg-[#FCF9F2] rounded-[3.5rem] border-2 border-[#F4EBD0] relative overflow-hidden group/card shadow-inner">
                            <h5 className="text-xl font-serif font-bold text-[#4A4031] mb-2">{stat.title}</h5>
                            <p className="text-[10px] text-[#C5A059] font-bold uppercase tracking-[0.3em] mb-8">Honored {stat.honored} of {stat.planned} Invitations</p>
                            <div className="h-2 w-full bg-white rounded-full overflow-hidden border-2 border-[#F4EBD0] shadow-inner">
                              <div className="h-full gold-gradient transition-all duration-[1500ms]" style={{ width: `${stat.consistency}%` }}></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#FCF9F2] p-12 md:p-16 rounded-[4.5rem] border-l-[12px] border-[#C5A059] shadow-inner relative">
                      <div className="absolute top-8 right-12 p-8 opacity-5 group-hover:opacity-10 transition-opacity"><svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg></div>
                      <span className="text-[11px] font-bold text-[#C5A059] uppercase tracking-[0.6em] mb-10 inline-block">The Oracle's Echo</span>
                      <p className="text-3xl text-[#4A4031] leading-relaxed italic font-medium font-serif max-w-3xl">"{ev.aiSummary}"</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Check-In Modal Overlay */}
      {focusedGoal && (
        <div className="fixed inset-0 z-[200] bg-[#4A4031]/80 backdrop-blur-2xl flex items-center justify-center p-6 animate-fade-in">
          <div className="w-full max-w-2xl bg-white p-16 rounded-[5rem] shadow-2xl border-4 border-[#C5A059]/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#F4EBD0]/20 rounded-bl-[15rem]"></div>
            <div className="relative z-10 space-y-12">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                   <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-[0.5em]">The Practice</span>
                   <h2 className="text-5xl font-serif text-[#4A4031] font-bold italic">{focusedGoal.title}</h2>
                </div>
                <button onClick={() => setFocusedGoal(null)} className="p-3 text-[#C5A059] hover:bg-[#FCF9F2] rounded-full transition-all"><svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"/></svg></button>
              </div>
              
              <form onSubmit={handleIndividualCheckIn} className="space-y-12">
                <div className="space-y-8">
                  <label className="block text-[11px] font-bold text-[#C5A059] uppercase tracking-[0.4em]">Internal Quality</label>
                  <div className="flex flex-wrap gap-4">
                    {MOODS.map(m => (
                      <button key={m.label} type="button" onClick={() => setCheckInMood(m.label)} className={`px-6 py-4 rounded-3xl border-2 transition-all duration-500 text-[10px] font-bold uppercase tracking-[0.3em] flex items-center gap-3 ${checkInMood === m.label ? 'gold-gradient text-white border-transparent shadow-xl scale-110' : 'bg-[#FCF9F2] text-[#9A7B4F] border-[#F4EBD0] hover:border-[#C5A059]/40'}`}>{m.emoji} {m.label}</button>
                    ))}
                  </div>
                </div>
                
                <div className="space-y-8">
                  <div className="flex justify-between items-center">
                    <label className="block text-[11px] font-bold text-[#C5A059] uppercase tracking-[0.4em]">Honored Minutes</label>
                    <span className="text-3xl font-serif font-bold text-[#4A4031]">{checkInMins}m</span>
                  </div>
                  <input type="range" min="5" max={Math.max(120, focusedGoal.durationMinutes * 2)} step="5" value={checkInMins} onChange={(e) => setCheckInMins(parseInt(e.target.value))} className="w-full h-3 bg-[#F4EBD0] rounded-full appearance-none cursor-pointer accent-[#C5A059]" />
                </div>
                
                <div className="space-y-8">
                  <label className="block text-[11px] font-bold text-[#C5A059] uppercase tracking-[0.4em]">Shared Clarity</label>
                  <textarea value={checkInReflection} onChange={(e) => setCheckInReflection(e.target.value)} placeholder="What did this movement reveal to you?" className="w-full h-40 p-8 bg-[#FCF9F2] border-2 border-[#F4EBD0] rounded-[3rem] text-lg font-serif italic outline-none focus:border-[#C5A059] transition-all shadow-inner" />
                </div>
                
                <button type="submit" disabled={isSubmitting} className="w-full py-6 gold-gradient text-white rounded-[2.5rem] font-bold uppercase tracking-[0.6em] text-xs shadow-2xl disabled:opacity-50 hover:tracking-[0.8em] hover:scale-[1.02] transition-all">
                  {isSubmitting ? 'Weaving...' : 'Inscribe Presence'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SVG Gradient Definitions */}
      <svg className="hidden">
        <defs>
          <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C5A059" />
            <stop offset="100%" stopColor="#9A7B4F" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};

export default MemberDashboard;
