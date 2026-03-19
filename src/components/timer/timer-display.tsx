"use client";

import { Play, Square, Clock, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTimer } from "@/hooks/use-timer";
import { formatDuration } from "@/lib/utils";
import type { FixedShiftDuration } from "@/types";

const FIXED_SHIFTS: FixedShiftDuration[] = [2, 3, 4];

export function TimerDisplay() {
  const {
    isRunning,
    isPendingReport,
    elapsedSeconds,
    fixedShiftTarget,
    start,
    startFixed,
    stop,
  } = useTimer();

  const progress = fixedShiftTarget
    ? Math.min((elapsedSeconds / fixedShiftTarget) * 100, 100)
    : null;

  return (
    <Card className="relative overflow-hidden">
      {isRunning && (
        <div className="absolute inset-x-0 top-0 h-1 bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-emerald-500 transition-all duration-1000 ease-linear"
            style={{ width: progress ? `${progress}%` : "100%" }}
          />
        </div>
      )}

      <CardContent className="p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
              <Timer className="h-5 w-5 text-slate-600 dark:text-slate-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Time Tracker
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isRunning
                  ? "Session in progress"
                  : isPendingReport
                    ? "Report required"
                    : "Ready to start"}
              </p>
            </div>
          </div>

          {isRunning && (
            <Badge variant="success" className="animate-pulse">
              <span className="mr-1.5 h-2 w-2 rounded-full bg-emerald-500 inline-block" />
              Live
            </Badge>
          )}
          {isPendingReport && (
            <Badge variant="warning">
              <span className="mr-1.5 h-2 w-2 rounded-full bg-amber-500 inline-block" />
              Pending Report
            </Badge>
          )}
        </div>

        <div className="flex flex-col items-center py-8">
          <div className="font-mono text-6xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {formatDuration(elapsedSeconds)}
          </div>

          {fixedShiftTarget && (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              Target: {formatDuration(fixedShiftTarget)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {!isRunning && !isPendingReport && (
            <>
              <Button
                onClick={start}
                variant="success"
                size="xl"
                className="w-full"
              >
                <Play className="h-5 w-5" />
                Start Session
              </Button>

              <div className="flex gap-3">
                {FIXED_SHIFTS.map((hours) => (
                  <Button
                    key={hours}
                    onClick={() => startFixed(hours)}
                    variant="outline"
                    size="lg"
                    className="flex-1"
                  >
                    <Clock className="h-4 w-4" />
                    {hours}h Shift
                  </Button>
                ))}
              </div>
            </>
          )}

          {isRunning && (
            <Button
              onClick={stop}
              variant="destructive"
              size="xl"
              className="w-full"
            >
              <Square className="h-5 w-5" />
              Stop Session
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
