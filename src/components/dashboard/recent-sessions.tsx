"use client";

import { Clock, FileText, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDuration } from "@/lib/utils";
import type { SessionStatus } from "@/types";

interface SessionItem {
  id: string;
  date: string;
  duration: number;
  status: SessionStatus;
  report: string | null;
}

const DEMO_SESSIONS: SessionItem[] = [
  {
    id: "1",
    date: "Today, 2:30 PM",
    duration: 7200,
    status: "COMPLETED",
    report: "Implemented user authentication flow with JWT tokens.",
  },
  {
    id: "2",
    date: "Today, 10:00 AM",
    duration: 10800,
    status: "COMPLETED",
    report: "Database schema design and migration setup for new features.",
  },
  {
    id: "3",
    date: "Yesterday, 3:15 PM",
    duration: 5400,
    status: "COMPLETED",
    report: "Fixed responsive layout issues on the dashboard view.",
  },
  {
    id: "4",
    date: "Yesterday, 9:00 AM",
    duration: 14400,
    status: "COMPLETED",
    report: "API endpoint development for work session management.",
  },
];

const statusConfig: Record<
  SessionStatus,
  { label: string; variant: "success" | "warning" | "secondary" }
> = {
  COMPLETED: { label: "Completed", variant: "success" },
  PENDING_REPORT: { label: "Pending", variant: "warning" },
  RUNNING: { label: "Running", variant: "secondary" },
};

export function RecentSessions() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
            <Clock className="h-5 w-5 text-slate-600 dark:text-slate-400" />
          </div>
          <CardTitle className="text-lg">Recent Sessions</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {DEMO_SESSIONS.map((session) => {
            const config = statusConfig[session.status];
            return (
              <div
                key={session.id}
                className="flex items-start gap-4 rounded-xl border border-slate-100 p-4 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-50">
                      {session.date}
                    </p>
                    <Badge variant={config.variant}>{config.label}</Badge>
                  </div>
                  {session.report && (
                    <p className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="line-clamp-2">{session.report}</span>
                    </p>
                  )}
                  <p className="mt-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
                    {formatDuration(session.duration)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
