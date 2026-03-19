"use client";

import { useEffect, useRef, useCallback } from "react";
import { useTimerStore } from "./use-timer-store";
import type { FixedShiftDuration } from "@/types";

const DEMO_USER_ID = "demo-user-001";
const DEMO_ORG_ID = "demo-org-001";

export function useTimer() {
  const store = useTimerStore();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (store.isRunning) {
      intervalRef.current = setInterval(() => {
        useTimerStore.getState().tick();
      }, 1000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [store.isRunning]);

  // Rehydrate elapsed time from persisted start time
  useEffect(() => {
    if (store.isRunning && store.currentSession) {
      const start = new Date(store.currentSession.startTime).getTime();
      const now = Date.now();
      const drift = Math.floor((now - start) / 1000);
      if (Math.abs(drift - store.elapsedSeconds) > 2) {
        useTimerStore.setState({ elapsedSeconds: drift });
      }
    }
  }, [store.isRunning, store.currentSession, store.elapsedSeconds]);

  const start = useCallback(() => {
    store.startSession(DEMO_USER_ID, DEMO_ORG_ID);
  }, [store]);

  const startFixed = useCallback(
    (duration: FixedShiftDuration) => {
      store.startFixedShift(DEMO_USER_ID, duration, DEMO_ORG_ID);
    },
    [store]
  );

  const stop = useCallback(() => {
    store.stopSession();
  }, [store]);

  const submitReport = useCallback(
    (content: string) => {
      return store.submitReport(content);
    },
    [store]
  );

  return {
    isRunning: store.isRunning,
    isPendingReport: store.isPendingReport,
    elapsedSeconds: store.elapsedSeconds,
    currentSession: store.currentSession,
    fixedShiftTarget: store.fixedShiftTarget,
    start,
    startFixed,
    stop,
    submitReport,
  };
}
