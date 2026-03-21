export type OrgRole = "ORG_ADMIN" | "ORG_MEMBER";
export type ProjectRole = "PROJECT_MANAGER" | "FREELANCER";
export type CurrencyCode = "USD" | "EUR" | "VND";
export type SessionStatus = "RUNNING" | "PENDING_REPORT" | "PENDING_REVIEW" | "COMPLETED" | "REJECTED";

export interface User {
  id: string;
  email: string;
  fullName: string | null;
  timezone: string;
  defaultHourlyRate: number;
  defaultCurrency: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Organisation {
  id: string;
  name: string;
  baseCurrency: string;
  settings: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface Project {
  id: string;
  orgId: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  currency: CurrencyCode;
  budgetLimit: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkSession {
  id: string;
  userId: string;
  projectId: string | null;
  orgId: string;
  startTime: Date;
  endTime: Date | null;
  status: SessionStatus;
  durationSeconds: number | null;
  hourlyRateAtTimestamp: number | null;
  localCurrencyCode: string | null;
  localAmount: number | null;
  exchangeRateToBase: number | null;
  baseAmount: number | null;
  reportContent: string | null;
  rejectionReason: string | null;
  metadata: any | null;
  createdAt: Date;
  updatedAt: Date;
}

export type FixedShiftDuration = 2 | 3 | 4;

export interface TimerState {
  isRunning: boolean;
  isPendingReport: boolean;
  currentSession: WorkSession | null;
  elapsedSeconds: number;
}

export interface DashboardStats {
  todayHours: number;
  weekHours: number;
  monthHours: number;
  todayEarnings: number;
  weekEarnings: number;
  monthEarnings: number;
  activeSessions: number;
  completedToday: number;
}
