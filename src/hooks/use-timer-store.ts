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
  apiDiscard: () => Promise<void>;
  apiShortReview: (justification: string) => Promise<boolean>;
  apiRehydrate: (userId: string) => Promise<void>;
}

/**
 * Singleton rehydration guard.
 *
 * Multiple consumers (ReportGuard, TimerDisplay, ProjectWorkspace) all call
 * `useTimer(userId)`, which internally calls `apiRehydrate`. Without this guard
 * every consumer would fire a concurrent GET /api/sessions request, causing
 * multiple state-set cycles that make isPendingReport flash true several times
 * and can stack duplicate modals on reload.
 *
 * The promise is intentionally module-scoped (not inside Zustand state) so that
 * it survives across store re-subscriptions but is reset when the userId changes.
 */
let _rehydratePromise: Promise<void> | null = null;
let _rehydratedForUserId: string | null = null;

/** Call this when the user logs out so the next login triggers a fresh rehydrate. */
export function resetRehydrateCache() {
  _rehydratePromise = null;
  _rehydratedForUserId = null;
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

      apiDiscard: async () => {
        const { currentSession } = get();
        if (!currentSession) return;
        set({ isLoading: true, error: null });
        try {
          await fetch(`/api/sessions/${currentSession.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "discard" }),
          });
        } catch {
          // Best-effort — always clear local state so user can start fresh
        } finally {
          get().clearSession();
          set({ isLoading: false });
        }
      },

      apiShortReview: async (justification) => {
        const { currentSession } = get();
        if (!currentSession) return false;
        set({ isLoading: true, error: null });
        try {
          const res = await fetch(`/api/sessions/${currentSession.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "short-review", justification }),
          });
          if (!res.ok) {
            const data = await res.json();
            set({ error: data.error || "Failed to submit for review" });
            return false;
          }
          get().clearSession();
          return true;
        } catch (err) {
          set({ error: (err as Error).message });
          return false;
        } finally {
          set({ isLoading: false });
        }
      },

      /**
       * Singleton rehydration: no matter how many components call this
       * simultaneously for the same userId, only ONE network request fires.
       * All parallel callers await the same promise.
       *
       * If the userId changes (e.g. after logout/login) the cache is busted
       * and a fresh call is made.
       */
      apiRehydrate: async (userId) => {
        // Bust cache when userId rotates (logout → login)
        if (_rehydratedForUserId !== userId) {
          _rehydratePromise = null;
          _rehydratedForUserId = userId;
        }

        if (_rehydratePromise) {
          // Another consumer already initiated a rehydrate for this userId.
          // Await the same promise — do NOT fire a second network request.
          return _rehydratePromise;
        }

        _rehydratePromise = (async () => {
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
            // Silent fail — local persisted state remains as fallback
          }
        })();

        return _rehydratePromise;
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
