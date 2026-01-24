
export type UserRole = 'user' | 'admin';
export type CohortStatus = 'active' | 'inactive';
export type GoalStatus = 'active' | 'paused' | 'completed' | 'archived';

export interface User {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  cohortId?: string | null;
  role: UserRole;
  onboardingCompleted?: boolean; // Tracks if the user has setup their first goal
  createdAt: number;
  lastLoginAt: number;
}

export interface Cohort {
  cohortId: string;
  name: string;
  startDate: number;
  endDate: number;
  status: CohortStatus;
  memberIds: string[];
}

export interface Goal {
  goalId: string;
  userId: string;
  cohortId: string; // Bound to a specific cohort journey
  title: string;
  description: string;
  category?: string;
  frequency: number; // times per week (derived from daysOfWeek length)
  daysOfWeek: number[]; // [0-6] where 0 is Sunday
  durationMinutes: number; // planned duration per session
  reminderTime?: string; // HH:mm format for daily nudge
  startDate: number;
  endDate: number;
  status: GoalStatus;
  createdAt: number;
}

export interface GoalLog {
  goalId: string;
  minutesSpent: number;
}

export interface CheckIn {
  checkInId: string;
  userId: string;
  cohortId: string; // Bound to a specific cohort journey
  date: string; // YYYY-MM-DD
  mood: string;
  reflection: string;
  goalLogs: GoalLog[];
  aiResponse?: string;
}

export interface WeeklyEvaluation {
  evaluationId: string;
  userId: string;
  cohortId: string; // Bound to a specific cohort journey
  weekNumber: number;
  startDate: string;
  endDate: string;
  goalStats: {
    goalId: string;
    title: string;
    planned: number;
    honored: number;
    consistency: number;
  }[];
  overallConsistency: number;
  aiSummary: string;
  createdAt: number;
}

export enum AppView {
  AUTH = 'AUTH',
  ROLE_SELECTION = 'ROLE_SELECTION',
  WAITING_ROOM = 'WAITING_ROOM',
  MEMBER_DASHBOARD = 'MEMBER_DASHBOARD',
  ADMIN_KEY_ENTRY = 'ADMIN_KEY_ENTRY',
  ADMIN_PORTAL = 'ADMIN_PORTAL',
  RESTRICTED = 'RESTRICTED'
}
