"use client";

import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WEEKLY_DATA = [
  { day: "Mon", hours: 6.5 },
  { day: "Tue", hours: 8.0 },
  { day: "Wed", hours: 5.0 },
  { day: "Thu", hours: 7.5 },
  { day: "Fri", hours: 4.0 },
  { day: "Sat", hours: 2.0 },
  { day: "Sun", hours: 0 },
];

const MAX_HOURS = 10;

export function WeeklyChart() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
            <BarChart3 className="h-5 w-5 text-slate-600 dark:text-slate-400" />
          </div>
          <div>
            <CardTitle className="text-lg">Weekly Overview</CardTitle>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Hours worked per day
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-end gap-3 h-40">
          {WEEKLY_DATA.map((item) => {
            const heightPct = (item.hours / MAX_HOURS) * 100;
            return (
              <div
                key={item.day}
                className="flex flex-1 flex-col items-center gap-2"
              >
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {item.hours > 0 ? `${item.hours}h` : "—"}
                </span>
                <div className="relative w-full flex-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-lg bg-gradient-to-t from-emerald-500 to-emerald-400 dark:from-emerald-600 dark:to-emerald-500 transition-all duration-500"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.day}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
