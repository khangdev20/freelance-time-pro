"use client";

import { useEffect, useRef, useCallback } from "react";
import { useTimerStore } from "./use-timer-store";
import type { FixedShiftDuration } from "@/types";

export function useTimer(userId: string | null = null) {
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

  useEffect(() => {
    if (userId) {
      useTimerStore.getState().apiRehydrate(userId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const start = useCallback(
    async (userId: string, projectId: string, orgId: string) => {
      await store.apiStart(userId, projectId, orgId);
    },
    [store]
  );

  const startFixed = useCallback(
    async (userId: string, projectId: string, orgId: string, duration: FixedShiftDuration) => {
      await store.apiStart(userId, projectId, orgId, duration);
    },
    [store]
  );

  const stop = useCallback(async () => {
    await store.apiStop();
  }, [store]);

  const submitReport = useCallback(
    async (content: string) => {
      return store.apiSubmitReport(content);
    },
    [store]
  );

  const discard = useCallback(async () => {
    await store.apiDiscard();
  }, [store]);

  const shortReview = useCallback(async (justification: string): Promise<boolean> => {
    return store.apiShortReview(justification);
  }, [store]);

  return {
    isRunning: store.isRunning,
    isPendingReport: store.isPendingReport,
    elapsedSeconds: store.elapsedSeconds,
    currentSession: store.currentSession,
    fixedShiftTarget: store.fixedShiftTarget,
    isLoading: store.isLoading,
    error: store.error,
    start,
    startFixed,
    stop,
    submitReport,
    discard,
    shortReview,
  };
}
