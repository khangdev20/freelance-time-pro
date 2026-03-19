import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WorkSession, SessionStatus, FixedShiftDuration } from "@/types";

interface TimerStore {
  currentSession: WorkSession | null;
  isRunning: boolean;
  isPendingReport: boolean;
  elapsedSeconds: number;
  fixedShiftTarget: number | null;

  startSession: (userId: string, orgId?: string | null) => void;
  startFixedShift: (
    userId: string,
    duration: FixedShiftDuration,
    orgId?: string | null
  ) => void;
  stopSession: () => void;
  submitReport: (content: string) => WorkSession | null;
  tick: () => void;
  reset: () => void;
}

export const useTimerStore = create<TimerStore>()(
  persist(
    (set, get) => ({
      currentSession: null,
      isRunning: false,
      isPendingReport: false,
      elapsedSeconds: 0,
      fixedShiftTarget: null,

      startSession: (userId, orgId = null) => {
        const session: WorkSession = {
          id: crypto.randomUUID(),
          userId,
          orgId,
          startTime: new Date(),
          endTime: null,
          status: "RUNNING" as SessionStatus,
          reportContent: null,
          durationSeconds: null,
          costInLocalCurrency: null,
          costInBaseCurrency: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        set({
          currentSession: session,
          isRunning: true,
          isPendingReport: false,
          elapsedSeconds: 0,
          fixedShiftTarget: null,
        });
      },

      startFixedShift: (userId, duration, orgId = null) => {
        const session: WorkSession = {
          id: crypto.randomUUID(),
          userId,
          orgId,
          startTime: new Date(),
          endTime: null,
          status: "RUNNING" as SessionStatus,
          reportContent: null,
          durationSeconds: null,
          costInLocalCurrency: null,
          costInBaseCurrency: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        set({
          currentSession: session,
          isRunning: true,
          isPendingReport: false,
          elapsedSeconds: 0,
          fixedShiftTarget: duration * 3600,
        });
      },

      stopSession: () => {
        const { currentSession, elapsedSeconds } = get();
        if (!currentSession) return;

        set({
          currentSession: {
            ...currentSession,
            endTime: new Date(),
            status: "PENDING_REPORT" as SessionStatus,
            durationSeconds: elapsedSeconds,
            updatedAt: new Date(),
          },
          isRunning: false,
          isPendingReport: true,
          fixedShiftTarget: null,
        });
      },

      submitReport: (content) => {
        const { currentSession, elapsedSeconds } = get();
        if (!currentSession) return null;

        const completed: WorkSession = {
          ...currentSession,
          status: "COMPLETED" as SessionStatus,
          reportContent: content,
          durationSeconds: elapsedSeconds,
          updatedAt: new Date(),
        };

        set({
          currentSession: null,
          isRunning: false,
          isPendingReport: false,
          elapsedSeconds: 0,
          fixedShiftTarget: null,
        });

        return completed;
      },

      tick: () => {
        const { isRunning, fixedShiftTarget, elapsedSeconds } = get();
        if (!isRunning) return;

        const next = elapsedSeconds + 1;

        if (fixedShiftTarget && next >= fixedShiftTarget) {
          get().stopSession();
          return;
        }

        set({ elapsedSeconds: next });
      },

      reset: () =>
        set({
          currentSession: null,
          isRunning: false,
          isPendingReport: false,
          elapsedSeconds: 0,
          fixedShiftTarget: null,
        }),
    }),
    {
      name: "freelancetime-timer",
      partialize: (state) => ({
        currentSession: state.currentSession,
        isRunning: state.isRunning,
        isPendingReport: state.isPendingReport,
        elapsedSeconds: state.elapsedSeconds,
        fixedShiftTarget: state.fixedShiftTarget,
      }),
    }
  )
);
