"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { MotionCard } from "@/components/ui/motion-card";
import { Button } from "@/components/ui/button";
export function WeeklyChart({
  weeklyData = [],
  monthlyData = []
}: {
  weeklyData?: { day: string; hours: number }[];
  monthlyData?: { day: string; hours: number }[];
}) {
  const [view, setView] = useState<"week" | "month">("week");

  const data = view === "week" ? weeklyData : monthlyData;
  const maxHours = 
    data.length === 0 ? 10 : 
    Math.max(...data.map(d => d.hours), view === "week" ? 10 : 40);

  return (
    <MotionCard>
      <div className="flex flex-col space-y-1.5 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent">
              <BarChart3 className="h-5 w-5 text-accent-foreground" />
            </div>
            <div>
              <div className="text-lg font-semibold leading-none tracking-tight">
                Activity Analytics
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Hours worked {view === "week" ? "per day" : "per week"}
              </p>
            </div>
          </div>
          <div className="flex bg-muted/50 p-1 rounded-md">
            <Button
              variant={view === "week" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("week")}
              className="h-7 text-xs px-2"
            >
              Week
            </Button>
            <Button
              variant={view === "month" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("month")}
              className="h-7 text-xs px-2"
            >
              Month
            </Button>
          </div>
        </div>
      </div>
      <div className="px-6 pb-6 pt-2">
        <div className="flex items-end gap-3 h-40">
          <AnimatePresence mode="wait">
            {data.map((item, i) => {
              const heightPct = (item.hours / maxHours) * 100;
              return (
                <div
                  key={view + item.day}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {item.hours > 0 ? `${item.hours}h` : "\u2014"}
                  </span>
                  <div className="relative w-full flex-1 rounded-lg bg-secondary overflow-hidden">
                    <motion.div
                      className="absolute inset-x-0 bottom-0 rounded-lg bg-linear-to-t from-primary to-primary/70"
                      initial={{ height: 0 }}
                      animate={{ height: `${heightPct}%` }}
                      transition={{
                        delay: i * 0.05,
                        duration: 0.5,
                        ease: "easeOut",
                      }}
                    />
                  </div>
                  <span className="text-[10px] sm:text-xs font-medium text-muted-foreground truncate max-w-full">
                    {item.day}
                  </span>
                </div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </MotionCard>
  );
}
