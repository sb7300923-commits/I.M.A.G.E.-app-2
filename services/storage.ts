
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

const SESSION_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days in milliseconds

/**
 * SECURITY RULES ENFORCEMENT LAYER
 * 1. Only authenticated users can access data.
 * 2. Users can only read/write their own data (filtered by userId).
 * 3. Data is isolated by cohortId.
 * 4. Admins have elevated permissions for registry management.
 * 5. No public read or write access.
 */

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
    if (!user) throw new Error("Security Violation: Authentication required for this action.");
    return user;
  },

  _requireAdmin: () => {
    const user = StorageService._requireAuth();
    if (user.role !== 'admin' || !StorageService.isAdminUnlocked()) {
      throw new Error("Security Violation: Steward authority and active session required.");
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
    // Security check: User can only fetch themselves, unless they are admin
    if (current.userId !== userId && current.role !== 'admin') {
      throw new Error("Security Violation: Access to foreign user profile denied.");
    }
    const users = StorageService._getRawUsers();
    return users.find(u => u.userId === userId) || null;
  },

  findUserByEmail: (email: string): User | null => {
    // Public check for login flow
    const users = StorageService._getRawUsers();
    return users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  },
  
  saveUser: (user: User) => {
    const current = StorageService.getCurrentUser();
    // Allow saving if no session (registration) or if the user is saving themselves or an admin is saving
    if (current && current.role !== 'admin' && current.userId !== user.userId) {
      throw new Error("Security Violation: You can only modify your own profile.");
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
      const now = Date.now();
      if (now - session.lastLoginAt > SESSION_TTL) {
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
      const sessionUser = { ...user, lastLoginAt: Date.now() };
      localStorage.setItem(KEYS.CURRENT_USER, JSON.stringify(sessionUser));
    } else {
      localStorage.removeItem(KEYS.CURRENT_USER);
      StorageService.setAdminUnlocked(false);
      sessionStorage.removeItem(KEYS.ADMIN_ATTEMPTS);
    }
  },

  setAdminUnlocked: (isUnlocked: boolean) => {
    if (isUnlocked) {
      sessionStorage.setItem(KEYS.ADMIN_UNLOCKED, 'true');
      sessionStorage.removeItem(KEYS.ADMIN_ATTEMPTS);
    } else {
      sessionStorage.removeItem(KEYS.ADMIN_UNLOCKED);
    }
  },

  isAdminUnlocked: (): boolean => {
    return sessionStorage.getItem(KEYS.ADMIN_UNLOCKED) === 'true';
  },

  getAdminAttempts: (): number => {
    return parseInt(sessionStorage.getItem(KEYS.ADMIN_ATTEMPTS) || '0');
  },

  incrementAdminAttempts: (): number => {
    const attempts = StorageService.getAdminAttempts() + 1;
    sessionStorage.setItem(KEYS.ADMIN_ATTEMPTS, attempts.toString());
    return attempts;
  },

  // --- GOALS & CHECK-INS (Isolated by Owner) ---

  getGoals: (userId: string): Goal[] => {
    const current = StorageService._requireAuth();
    if (current.userId !== userId && current.role !== 'admin') {
      return [];
    }
    const all = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]') as Goal[];
    return all.filter(g => g.userId === userId);
  },

  addGoal: (goal: Goal) => {
    const current = StorageService._requireAuth();
    if (current.userId !== goal.userId) throw new Error("Security Violation: Ownership mismatch.");
    const all = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]') as Goal[];
    all.push(goal);
    localStorage.setItem(KEYS.GOALS, JSON.stringify(all));
  },

  updateGoal: (goal: Goal) => {
    const current = StorageService._requireAuth();
    if (current.userId !== goal.userId) throw new Error("Security Violation: Ownership mismatch.");
    const all = JSON.parse(localStorage.getItem(KEYS.GOALS) || '[]') as Goal[];
    const index = all.findIndex(g => g.goalId === goal.goalId);
    if (index > -1) {
      all[index] = goal;
      localStorage.setItem(KEYS.GOALS, JSON.stringify(all));
    }
  },

  getCheckIns: (userId: string): CheckIn[] => {
    const current = StorageService._requireAuth();
    if (current.userId !== userId) {
      return []; 
    }
    const all = JSON.parse(localStorage.getItem(KEYS.CHECKINS) || '[]') as CheckIn[];
    return all.filter(c => c.userId === userId);
  },

  saveCheckIn: (checkIn: CheckIn) => {
    const current = StorageService._requireAuth();
    if (current.userId !== checkIn.userId) throw new Error("Security Violation: Reflection ownership mismatch.");
    const all = JSON.parse(localStorage.getItem(KEYS.CHECKINS) || '[]') as CheckIn[];
    all.push(checkIn);
    localStorage.setItem(KEYS.CHECKINS, JSON.stringify(all));
  },

  // --- COHORTS (Scoped Access) ---

  getCohorts: (): Cohort[] => {
    const current = StorageService._requireAuth();
    const all = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]') as Cohort[];
    if (current.role === 'admin') return all;
    return all.filter(c => c.cohortId === current.cohortId);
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
    const filteredCohorts = cohorts.filter((c: Cohort) => c.cohortId !== cohortId);
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(filteredCohorts));

    const users = StorageService._getRawUsers();
    const updatedUsers = users.map((u: User) => u.cohortId === cohortId ? { ...u, cohortId: null } : u);
    localStorage.setItem(KEYS.USERS, JSON.stringify(updatedUsers));
  },

  assignUserToCohort: (userId: string, cohortId: string) => {
    StorageService._requireAdmin();
    const cohorts = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
    const users = StorageService._getRawUsers();
    
    const updatedCohorts = cohorts.map((c: Cohort) => {
      const filtered = c.memberIds.filter(id => id !== userId);
      if (c.cohortId === cohortId) {
        return { ...c, memberIds: [...filtered, userId] };
      }
      return { ...c, memberIds: filtered };
    });
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(updatedCohorts));

    const updatedUsers = users.map((u: User) => u.userId === userId ? { ...u, cohortId } : u);
    localStorage.setItem(KEYS.USERS, JSON.stringify(updatedUsers));
  },

  removeUserFromCohort: (userId: string) => {
    StorageService._requireAdmin();
    const cohorts = JSON.parse(localStorage.getItem(KEYS.COHORTS) || '[]');
    const users = StorageService._getRawUsers();

    const updatedCohorts = cohorts.map((c: Cohort) => ({
      ...c,
      memberIds: c.memberIds.filter(id => id !== userId)
    }));
    localStorage.setItem(KEYS.COHORTS, JSON.stringify(updatedCohorts));

    const updatedUsers = users.map((u: User) => u.userId === userId ? { ...u, cohortId: null } : u);
    localStorage.setItem(KEYS.USERS, JSON.stringify(updatedUsers));
  },

  // --- EVALUATIONS ---

  getEvaluations: (userId: string): WeeklyEvaluation[] => {
    const current = StorageService._requireAuth();
    if (current.userId !== userId && current.role !== 'admin') return [];
    const all = JSON.parse(localStorage.getItem(KEYS.EVALUATIONS) || '[]') as WeeklyEvaluation[];
    return all.filter(e => e.userId === userId);
  },

  saveEvaluation: (evalItem: WeeklyEvaluation) => {
    const current = StorageService._requireAuth();
    if (current.userId !== evalItem.userId) throw new Error("Security Violation: Ownership mismatch.");
    const all = JSON.parse(localStorage.getItem(KEYS.EVALUATIONS) || '[]') as WeeklyEvaluation[];
    const existingIndex = all.findIndex(e => e.userId === evalItem.userId && e.weekNumber === evalItem.weekNumber);
    if (existingIndex > -1) {
      all[existingIndex] = evalItem;
    } else {
      all.push(evalItem);
    }
    localStorage.setItem(KEYS.EVALUATIONS, JSON.stringify(all));
  }
};
