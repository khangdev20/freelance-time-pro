import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WorkSession, FixedShiftDuration } from "@/types";

interface TimerStore {
  currentSession: WorkSession | null;
  serverStartTime: string | null;
  isRunning: boolean;
  isPendingReport: boolean;
  elapsedSeconds: number;
  fixedShiftTarget: number | null;
  isLoading: boolean;
  error: string | null;

  setSession: (session: WorkSession, fixedShiftSeconds?: number | null) => void;
  clearSession: () => void;
  tick: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  apiStart: (userId: string, projectId: string, orgId: string, fixedShiftHours?: FixedShiftDuration) => Promise<void>;
  apiStop: () => Promise<void>;
  apiSubmitReport: (content: string) => Promise<WorkSession | null>;
  apiRehydrate: (userId: string) => Promise<void>;
}

export const useTimerStore = create<TimerStore>()(
  persist(
    (set, get) => ({
      currentSession: null,
      serverStartTime: null,
      isRunning: false,
      isPendingReport: false,
      elapsedSeconds: 0,
      fixedShiftTarget: null,
      isLoading: false,
      error: null,
// ... [keeping internal unchanged]
      setSession: (session, fixedShiftSeconds = null) => {
        const isRunning = session.status === "RUNNING";
        const isPendingReport = session.status === "PENDING_REPORT";

        let elapsed = 0;
        if (isRunning) {
          elapsed = Math.floor(
            (Date.now() - new Date(session.startTime).getTime()) / 1000
          );
        } else if (session.durationSeconds != null) {
          elapsed = session.durationSeconds;
        }

        set({
          currentSession: session,
          serverStartTime: new Date(session.startTime).toISOString(),
          isRunning,
          isPendingReport,
          elapsedSeconds: elapsed,
          fixedShiftTarget: fixedShiftSeconds,
          error: null,
        });
      },

      clearSession: () =>
        set({
          currentSession: null,
          serverStartTime: null,
          isRunning: false,
          isPendingReport: false,
          elapsedSeconds: 0,
          fixedShiftTarget: null,
          error: null,
        }),

      tick: () => {
        const { isRunning, serverStartTime, fixedShiftTarget } = get();
        if (!isRunning || !serverStartTime) return;

        const elapsed = Math.floor(
          (Date.now() - new Date(serverStartTime).getTime()) / 1000
        );

        if (fixedShiftTarget && elapsed >= fixedShiftTarget) {
          get().apiStop();
          return;
        }

        set({ elapsedSeconds: elapsed });
      },

      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),

      apiStart: async (userId, projectId, orgId, fixedShiftHours) => {
        const { isRunning, isPendingReport } = get();
        if (isRunning || isPendingReport) return;

        set({ isLoading: true, error: null });

        try {
          const fixedShiftSeconds = fixedShiftHours
            ? fixedShiftHours * 3600
            : undefined;

          const res = await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, projectId, orgId, fixedShiftSeconds }),
          });

          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Failed to start session");
          }

          const { session, fixedShiftSeconds: fss } = await res.json();
          get().setSession(session, fss);
        } catch (err) {
          set({ error: (err as Error).message });
        } finally {
          set({ isLoading: false });
        }
      },

      apiStop: async () => {
        const { currentSession } = get();
        if (!currentSession || currentSession.status !== "RUNNING") return;

        set({ isLoading: true, error: null });

        try {
          const res = await fetch(`/api/sessions/${currentSession.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "stop" }),
          });

          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Failed to stop session");
          }

          const { session } = await res.json();
          get().setSession(session);
        } catch (err) {
          set({ error: (err as Error).message });
        } finally {
          set({ isLoading: false });
        }
      },

      apiSubmitReport: async (content) => {
        const { currentSession } = get();
        if (!currentSession || currentSession.status !== "PENDING_REPORT") {
          return null;
        }

        set({ isLoading: true, error: null });

        try {
          const res = await fetch(`/api/sessions/${currentSession.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "report", reportContent: content }),
          });

          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Failed to submit report");
          }

          const { session } = await res.json();
          get().clearSession();
          return session as WorkSession;
        } catch (err) {
          set({ error: (err as Error).message });
          return null;
        } finally {
          set({ isLoading: false });
        }
      },

      apiRehydrate: async (userId) => {
        try {
          const res = await fetch(`/api/sessions?userId=${userId}`);
          if (!res.ok) return;

          const { session } = await res.json();
          if (session) {
            get().setSession(session);
          } else {
            const { isRunning, isPendingReport } = get();
            if (isRunning || isPendingReport) {
              get().clearSession();
            }
          }
        } catch {
          // Silent fail on rehydrate — local persisted state remains
        }
      },
    }),
    {
      name: "freelancetime-timer",
      partialize: (state) => ({
        currentSession: state.currentSession,
        serverStartTime: state.serverStartTime,
        isRunning: state.isRunning,
        isPendingReport: state.isPendingReport,
        elapsedSeconds: state.elapsedSeconds,
        fixedShiftTarget: state.fixedShiftTarget,
      }),
    }
  )
);
