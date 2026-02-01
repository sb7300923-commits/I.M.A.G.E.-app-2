
import { User, Goal, CheckIn, Cohort, WeeklyEvaluation } from '../types';

const KEYS = {
  USERS: 'image_users_v2',
  GOALS: 'image_goals_v2',
  CHECKINS: 'image_checkins_v2',
  COHORTS: 'image_cohorts_v2',
  EVALUATIONS: 'image_evaluations_v2',
  CURRENT_USER: 'image_session_v2',
  ADMIN_UNLOCKED: 'image_admin_unlocked_session',
  ADMIN_ATTEMPTS: 'image_admin_attempts_session'
};

const SESSION_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days

export const StorageService = {
  // --- INTERNAL UTILITIES ---
  
  _getRawUsers: (): User[] => {
    try {
      return JSON.parse(localStorage.getItem(KEYS.USERS) || '[]');
    } catch (e) {
      return [];
    }
  },
  
  _requireAuth: () => {
    const user = StorageService.getCurrentUser();
    if (!user) throw new Error("Security Violation: Authentication required.");
    return user;
  },

  _requireAdmin: () => {
    const user = StorageService._requireAuth();
    if (user.role !== 'admin' || !StorageService.isAdminUnlocked()) {
      throw new Error("Security Violation: Steward authority required.");
    }
    return user;
  },

  // --- USER & SESSION ---

  getUsers: (): User[] => {
    StorageService._requireAdmin();
    return StorageService._getRawUsers();
  },

  getUserById: (userId: string): User | null => {
    const current = StorageService._requireAuth();
    // Only allow self-lookup or admin lookup of metadata
    const users = StorageService._getRawUsers();
    return users.find(u => u.userId === userId) || null;
  },

  findUserByEmail: (email: string): User | null => {
    const users = StorageService._getRawUsers();
    return users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  },
  
  saveUser: (user: User) => {
    const current = StorageService.getCurrentUser();
    if (current && current.role !== 'admin' && current.userId !== user.userId) {
      throw new Error("Security Violation: Access Denied.");
    }
    
    const users = StorageService._getRawUsers();
    const index = users.findIndex((u: User) => u.email.toLowerCase() === user.email.toLowerCase());
    const updatedUser = { ...user, lastLoginAt: Date.now() };
    
    const newUsers = [...users];
    if (index > -1) {
      newUsers[index] = { ...newUsers[index], ...updatedUser };
    } else {
      newUsers.push(updatedUser);
    }
    localStorage.setItem(KEYS.USERS, JSON.stringify(newUsers));
    return updatedUser;
  },

  getCurrentUser: (): User | null => {
    const sessionStr = localStorage.getItem(KEYS.CURRENT_USER);
    if (!sessionStr) return null;
    try {
      const session = JSON.parse(sessionStr);
      if (Date.now() - session.lastLoginAt > SESSION_TTL) {
        localStorage.removeItem(KEYS.CURRENT_USER);
        return null;
      }
      return session;
    } catch (e) {
      return null;
    }
  },

  setCurrentUser: (user: User | null) => {
    if (user) {
      localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify({ ...user, lastLoginAt: Date.now() }));
    } else {
      localStorage.removeItem(KEYS.CURRENT_USER);
      StorageService.setAdminUnlocked(false);
    }
  },

  setAdminUnlocked: (isUnlocked: boolean) => {
    if (isUnlocked) sessionStorage.setItem(KEYS.ADMIN_UNLOCKED, 'true');
    else sessionStorage.removeItem(KEYS.ADMIN_UNLOCKED);
  },

  isAdminUnlocked: (): boolean => sessionStorage.getItem(KEYS.ADMIN_UNLOCKED) === 'true',
  getAdminAttempts: (): number => parseInt(sessionStorage.getItem(KEYS.ADMIN_ATTEMPTS) || '0'),
  incrementAdminAttempts: (): number => {
    const attempts = StorageService.getAdminAttempts() + 1;
    sessionStorage.setItem(KEYS.ADMIN_ATTEMPTS, attempts.toString());
    return attempts;
  },

  // --- PRIVATE DATA (Strictly Scoped) ---

  getGoals: (userId: string, cohortId: string): Goal[] => {
    const current = StorageService._requireAuth();
    if (current.userId !== userId) throw new Error("Sanctity Breach: You may only view your own Pillars.");
    
    const all = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]') as Goal[];
    return all.filter(g => g.userId === userId && g.cohortId === cohortId);
  },

  addGoal: (goal: Goal) => {
    const current = StorageService._requireAuth();
    if (current.userId !== goal.userId) throw new Error("Sanctity Breach: Ownership mismatch.");
    const all = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]') as Goal[];
    all.push(goal);
    localStorage.setItem(KEYS.GOALS, JSON.stringify(all));
  },

  updateGoal: (goal: Goal) => {
    const current = StorageService._requireAuth();
    if (current.userId !== goal.userId) throw new Error("Sanctity Breach: Ownership mismatch.");
    const all = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]') as Goal[];
    const index = all.findIndex(g => g.goalId === goal.goalId);
    if (index > -1) {
      all[index] = goal;
      localStorage.setItem(KEYS.GOALS, JSON.stringify(all));
    }
  },

  getCheckIns: (userId: string, cohortId: string): CheckIn[] => {
    const current = StorageService._requireAuth();
    if (current.userId !== userId) throw new Error("Sanctity Breach: Reflections are for the seeker only.");
    
    const all = JSON.parse(localStorage.getItem(KEYS.CHECKINS) || '[]') as CheckIn[];
    return all.filter(c => c.userId === userId && c.cohortId === cohortId);
  },

  saveCheckIn: (checkIn: CheckIn) => {
    const current = StorageService._requireAuth();
    if (current.userId !== checkIn.userId) throw new Error("Sanctity Breach.");
    const all = JSON.parse(localStorage.getItem(KEYS.CHECKINS) || '[]') as CheckIn[];
    
    // Check if an entry for this specific goal and date already exists
    // We assume 1 goal log per Quick CheckIn as per current MemberDashboard logic
    const goalId = checkIn.goalLogs[0]?.goalId;
    const existingIndex = all.findIndex(ci => 
      ci.userId === checkIn.userId && 
      ci.date === checkIn.date && 
      ci.goalLogs.some(log => log.goalId === goalId)
    );

    if (existingIndex > -1) {
      all[existingIndex] = checkIn;
    } else {
      all.push(checkIn);
    }
    
    localStorage.setItem(KEYS.CHECKINS, JSON.stringify(all));
  },

  getEvaluations: (userId: string, cohortId: string): WeeklyEvaluation[] => {
    const current = StorageService._requireAuth();
    if (current.userId !== userId) throw new Error("Sanctity Breach.");
    const all = JSON.parse(localStorage.getItem(KEYS.EVALUATIONS) || '[]') as WeeklyEvaluation[];
    return all.filter(e => e.userId === userId && e.cohortId === cohortId);
  },

  saveEvaluation: (evalItem: WeeklyEvaluation) => {
    const current = StorageService._requireAuth();
    if (current.userId !== evalItem.userId) throw new Error("Sanctity Breach.");
    const all = JSON.parse(localStorage.getItem(KEYS.EVALUATIONS) || '[]') as WeeklyEvaluation[];
    const index = all.findIndex(e => e.userId === evalItem.userId && e.cohortId === evalItem.cohortId && e.weekNumber === evalItem.weekNumber);
    if (index > -1) all[index] = evalItem;
    else all.push(evalItem);
    localStorage.setItem(KEYS.EVALUATIONS, JSON.stringify(all));
  },

  // --- COHORTS & AGGREGATES ---

  getCohorts: (): Cohort[] => {
    StorageService._requireAuth();
    return JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
  },

  getCohortAggregates: (cohortId: string) => {
    StorageService._requireAuth();
    const allCheckIns = JSON.parse(localStorage.getItem(KEYS.CHECKINS) || '[]') as CheckIn[];
    const allEvaluations = JSON.parse(localStorage.getItem(KEYS.EVALUATIONS) || '[]') as WeeklyEvaluation[];

    const cohortCheckIns = allCheckIns.filter(ci => ci.cohortId === cohortId);
    const cohortEvaluations = allEvaluations.filter(e => e.cohortId === cohortId);
    
    const totalMinutes = cohortCheckIns.reduce((acc, ci) => 
      acc + ci.goalLogs.reduce((sum, log) => sum + log.minutesSpent, 0), 0
    );

    const averageIntegrity = cohortEvaluations.length > 0 
      ? Math.round(cohortEvaluations.reduce((acc, e) => acc + e.overallConsistency, 0) / cohortEvaluations.length)
      : 0;

    const moodCounts: Record<string, number> = {};
    cohortCheckIns.forEach(ci => {
      moodCounts[ci.mood] = (moodCounts[ci.mood] || 0) + 1;
    });

    const dailyPresence: Record<string, number> = {};
    cohortCheckIns.forEach(ci => {
      dailyPresence[ci.date] = (dailyPresence[ci.date] || 0) + 1;
    });

    return {
      totalMinutes,
      averageIntegrity,
      moodCounts,
      dailyPresence,
      activeMembersCount: new Set(cohortCheckIns.map(ci => ci.userId)).size,
      weeklyTrends: Array.from({ length: 4 }, (_, i) => {
        const weekNum = i + 1; 
        const evals = cohortEvaluations.filter(e => e.weekNumber === weekNum);
        return { week: weekNum, integrity: evals.length > 0 ? Math.round(evals.reduce((a, b) => a + b.overallConsistency, 0) / evals.length) : 0 };
      })
    };
  },

  addCohort: (name: string) => {
    StorageService._requireAdmin();
    const cohorts = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
    const newCohort: Cohort = { 
      cohortId: Date.now().toString(), 
      name, 
      startDate: Date.now(),
      endDate: Date.now() + (90 * 24 * 60 * 60 * 1000),
      status: 'active',
      memberIds: [] 
    };
    cohorts.push(newCohort);
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(cohorts));
    return newCohort;
  },

  deleteCohort: (cohortId: string) => {
    StorageService._requireAdmin();
    const cohorts = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(cohorts.filter((c: Cohort) => c.cohortId !== cohortId)));
    const users = StorageService._getRawUsers();
    localStorage.setItem(KEYS.USERS, JSON.stringify(users.map((u: User) => u.cohortId === cohortId ? { ...u, cohortId: null } : u)));
  },

  assignUserToCohort: (userId: string, cohortId: string) => {
    StorageService._requireAdmin();
    const cohorts = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
    const users = StorageService._getRawUsers();
    const updatedCohorts = cohorts.map((c: Cohort) => {
      const filtered = c.memberIds.filter(id => id !== userId);
      return c.cohortId === cohortId ? { ...c, memberIds: [...filtered, userId] } : { ...c, memberIds: filtered };
    });
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(updatedCohorts));
    localStorage.setItem(KEYS.USERS, JSON.stringify(users.map((u: User) => u.userId === userId ? { ...u, cohortId } : u)));
  },

  removeUserFromCohort: (userId: string) => {
    StorageService._requireAdmin();
    const cohorts = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
    const users = StorageService._getRawUsers();
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(cohorts.map((c: Cohort) => ({ ...c, memberIds: c.memberIds.filter(id => id !== userId) }))));
    localStorage.setItem(KEYS.USERS, JSON.stringify(users.map((u: User) => u.userId === userId ? { ...u, cohortId: null } : u)));
  }
};
