export type UserRole = "ADMIN" | "USER";

export type SessionStatus = "RUNNING" | "PENDING_REPORT" | "COMPLETED";

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  hourlyRate: number;
  currencyCode: string;
  orgId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Organisation {
  id: string;
  name: string;
  baseCurrency: string;
  slackWebhook: string | null;
  discordWebhook: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Group {
  id: string;
  name: string;
  orgId: string;
  slackWebhook: string | null;
  discordWebhook: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkSession {
  id: string;
  userId: string;
  orgId: string | null;
  startTime: Date;
  endTime: Date | null;
  status: SessionStatus;
  reportContent: string | null;
  durationSeconds: number | null;
  costInLocalCurrency: number | null;
  costInBaseCurrency: number | null;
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
