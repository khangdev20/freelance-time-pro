"use client";

import { useEffect, useState } from "react";
import { Play, Square, Clock, Timer, Loader2, Briefcase } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { MotionCard } from "@/components/ui/motion-card";
import { Badge } from "@/components/ui/badge";
import { useTimer } from "@/hooks/use-timer";
import { formatDuration, formatCurrency, calculateCost } from "@/lib/utils";
import type { FixedShiftDuration } from "@/types";
import { supabase } from "@/lib/supabase";

const FIXED_SHIFTS: FixedShiftDuration[] = [2, 3, 4];

export function TimerDisplay({ scopedProjectId }: { scopedProjectId?: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(scopedProjectId || "");
  const [liveRate, setLiveRate] = useState(0);

  const {
    isRunning,
    isPendingReport,
    elapsedSeconds,
    fixedShiftTarget,
    isLoading,
    currentSession,
    error,
    start,
    startFixed,
    stop,
  } = useTimer(userId);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUserId(session.user.id);
        fetchProjects(session.user.id);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          setUserId(session.user.id);
          fetchProjects(session.user.id);
        } else {
          setUserId(null);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const fetchProjects = async (uid: string) => {
    try {
      const res = await fetch("/api/freelancer/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: uid }),
      });
      if (res.ok) {
        const { projects } = await res.json();
        setProjects(projects);
        if (projects.length > 0 && !scopedProjectId) {
          setSelectedProjectId(projects[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  useEffect(() => {
    if (isRunning && currentSession?.projectId) {
       const active = projects.find(p => p.id === currentSession.projectId);
       setLiveRate(active?.hourlyRate || 0);
    } else {
       setLiveRate(selectedProject?.hourlyRate || 0);
    }
  }, [isRunning, currentSession?.projectId, selectedProject, projects]);

  const handleStart = () => {
    if (!userId || !selectedProject) return;
    start(userId, selectedProject.id, selectedProject.orgId);
  };

  const handleStartFixed = (hours: FixedShiftDuration) => {
    if (!userId || !selectedProject) return;
    startFixed(userId, selectedProject.id, selectedProject.orgId, hours);
  };

  const progress = fixedShiftTarget
    ? Math.min((elapsedSeconds / fixedShiftTarget) * 100, 100)
    : null;

  const liveCost = calculateCost(elapsedSeconds, liveRate);

  return (
    <MotionCard className="relative overflow-hidden h-full border-primary/10 shadow-sm" hoverScale={1.01}>
      {isRunning && (
        <div className="absolute inset-x-0 top-0 h-1 bg-secondary">
          <motion.div
            className="h-full bg-primary"
            animate={{ width: progress ? `${progress}%` : "100%" }}
            transition={{ duration: 1, ease: "linear" }}
          />
        </div>
      )}

      <div className="flex flex-col justify-between h-full p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground shadow-sm">
              <Timer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Time Tracker</h2>
              <p className="text-sm text-muted-foreground">
                {isLoading
                  ? "Connecting\u2026"
                  : isRunning
                    ? "Session in progress"
                    : isPendingReport
                      ? "Report required"
                      : "Ready to start"}
              </p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {isRunning && (
              <motion.div
                key="live"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <Badge variant="success" className="animate-pulse shadow-sm px-2.5 py-0.5 border-0">
                  <span className="mr-1.5 h-2 w-2 rounded-full bg-success inline-block shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
                  Live
                </Badge>
              </motion.div>
            )}
            {isPendingReport && (
              <motion.div
                key="pending"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <Badge variant="warning">
                  <span className="mr-1.5 h-2 w-2 rounded-full bg-warning inline-block" />
                  Pending Report
                </Badge>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Project Selection Selector if NOT running/pending and NOT locked directly to a specific project route */}
        <AnimatePresence mode="wait">
          {!isRunning && !isPendingReport && !scopedProjectId && (
            <motion.div
               initial={{ opacity: 0, height: 0 }}
               animate={{ opacity: 1, height: "auto" }}
               exit={{ opacity: 0, height: 0 }}
               className="mb-4 space-y-2 overflow-hidden"
            >
              <label className="text-sm font-medium flex items-center gap-1.5 text-muted-foreground">
                <Briefcase className="h-4 w-4" /> Select Project Context
              </label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 outline-none focus:ring-2 focus:ring-ring"
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                disabled={projects.length === 0}
              >
                {projects.length === 0 ? (
                  <option value="">No valid projects available</option>
                ) : (
                  projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name} (${p.hourlyRate}/hr)</option>
                  ))
                )}
              </select>
            </motion.div>
          )}
        </AnimatePresence>

        {(isRunning || isPendingReport) && currentSession?.projectId && (
           <div className="mb-2 text-center text-sm font-medium text-muted-foreground flex items-center justify-center gap-1">
             <Briefcase className="h-4 w-4" /> 
             {projects.find(p => p.id === currentSession.projectId)?.name || "Active Project"}
           </div>
        )}

        <div className="flex flex-col items-center py-6 flex-1 justify-center relative">
          <motion.div
            key={elapsedSeconds}
            initial={false}
            animate={{ scale: [1, 1.02, 1] }}
            transition={{ duration: 0.2 }}
            className="font-mono text-6xl font-bold tracking-tight tabular-nums text-foreground"
          >
            {formatDuration(elapsedSeconds)}
          </motion.div>

          {isRunning && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-3 text-lg font-semibold text-primary tabular-nums"
            >
              {formatCurrency(liveCost, "USD")}
            </motion.p>
          )}

          {fixedShiftTarget && (
            <p className="mt-2 text-sm text-muted-foreground bg-secondary px-3 py-1 rounded-full">
              Target: {formatDuration(fixedShiftTarget)}
            </p>
          )}

          {error && (
            <p className="mt-2 text-xs text-destructive bg-destructive/10 px-2 py-1 rounded">{error}</p>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <AnimatePresence mode="wait">
            {!isRunning && !isPendingReport && (
              <motion.div
                key="start-controls"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="flex flex-col gap-3"
              >
                <Button
                  onClick={handleStart}
                  variant="success"
                  size="xl"
                  className="w-full text-base"
                  disabled={isLoading || !selectedProjectId}
                >
                  {isLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-success-foreground" />
                  ) : (
                    <>
                      <Play className="h-5 w-5 mr-2" fill="currentColor" />
                      Start Session
                    </>
                  )}
                </Button>

                <div className="flex gap-2">
                  {FIXED_SHIFTS.map((hours) => (
                    <Button
                      key={hours}
                      onClick={() => handleStartFixed(hours)}
                      variant="outline"
                      className="flex-1 bg-card hover:bg-success hover:text-success-foreground hover:border-success transition-colors"
                      disabled={isLoading || !selectedProjectId}
                    >
                      <Clock className="h-4 w-4 mr-1.5" />
                      {hours}h Shift
                    </Button>
                  ))}
                </div>
              </motion.div>
            )}

            {isRunning && (
              <motion.div
                key="stop-control"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
              >
                <Button
                  onClick={stop}
                  variant="destructive"
                  size="xl"
                  className="w-full text-base group"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin mx-auto text-destructive-foreground" />
                  ) : (
                    <>
                      <Square className="h-5 w-5 mr-2 group-hover:scale-110 transition-transform" fill="currentColor" />
                      Stop Session
                    </>
                  )}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionCard>
  );
}
