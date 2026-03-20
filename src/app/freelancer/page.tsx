"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  Calendar,
  CheckCircle2,
  Zap,
  User,
  Loader2
} from "lucide-react";
import { ProjectSelector } from "@/components/dashboard/project-selector";
import { StatCard } from "@/components/dashboard/stat-card";
import { EarningsSession, EarningsMonthly } from "@/components/dashboard/earnings-module";
import { RecentSessions } from "@/components/dashboard/recent-sessions";
import { WeeklyChart } from "@/components/dashboard/weekly-chart";
import { IntegrationsModule } from "@/components/dashboard/integrations-module";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { HeaderProfile } from "@/components/layout/header-profile";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchDashboardData(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          fetchDashboardData(session.user.id);
        } else {
          setData(null);
          setLoading(false);
        }
      }
    );

    return () => authListener.subscription.unsubscribe();
  }, []);

  const fetchDashboardData = async (uid: string) => {
    try {
      const res = await fetch(`/api/freelancer/dashboard?userId=${uid}`);
      if (res.ok) {
        const payload = await res.json();
        setData(payload);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary opacity-50" />
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary/70 shadow-lg shadow-primary/20">
                <Zap className="h-5 w-5 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-bold">
                FreelanceTime
                <span className="text-primary"> Pro</span>
              </h1>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Welcome back &mdash; here&apos;s your work overview.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <HeaderProfile />
          </div>
        </header>

        <div className="grid auto-rows-min gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-4 relative z-0">
          {/* Active Assignments takes the full width and acts as the top section */}
          <div className="col-span-1 md:col-span-2 lg:col-span-4 relative z-10 overflow-hidden mb-2">
            <h2 className="text-xl font-bold mb-4 tracking-tight flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" /> Active Assignments
            </h2>
            <ProjectSelector projects={data.projects} loading={loading} />
          </div>

          {/* Performance Statistics - Earnings row */}
          <div className="col-span-1 lg:col-span-1 w-full h-full relative z-0">
            <EarningsSession todayTotal={data.totalEarned} projects={data.projects} />
          </div>
          <div className="col-span-1 lg:col-span-1 w-full h-full relative z-0">
            <EarningsMonthly monthlyEarned={data.stats.monthlyEarned} />
          </div>

          {/* Timeline Chart taking 2 cols */}
          <div className="col-span-1 md:col-span-2 lg:col-span-2 w-full h-full relative z-0">
            <WeeklyChart />
          </div>

          {/* Recent Logs taking 2 cols, maybe spanning 2 rows if desired, but removed to prevent overlap */}
          <div className="col-span-1 md:col-span-2 lg:col-span-2 flex flex-col relative z-0">
            <RecentSessions sessions={data.recentLogs} />
          </div>

          {/* Integrations */}
          <div className="col-span-1 md:col-span-2 lg:col-span-2 w-full h-full relative z-0">
            <IntegrationsModule />
          </div>

          <div className="col-span-1 bg-card rounded-xl">
            <StatCard
              title="This Week"
              value={`${data.stats.weeklyHours}h`}
              subtitle={`Target: 40h`}
              icon={Calendar}
              iconClassName="bg-violet-100 dark:bg-violet-900/30"
            />
          </div>
          <div className="col-span-1 bg-card rounded-xl">
            <StatCard
              title="Completed"
              value={`${data.stats.completedSessionsCount}`}
              subtitle="All time sessions"
              icon={CheckCircle2}
              iconClassName="bg-teal-100 dark:bg-teal-900/30"
            />
          </div>
          <div className="col-span-1 bg-card rounded-xl">
            <StatCard
              title="Avg Session"
              value={data.stats.completedSessionsCount > 0 ? `${Math.floor(data.totalHours / data.stats.completedSessionsCount)}h` : "0h"}
              subtitle="Lifetime"
              icon={Clock}
              iconClassName="bg-rose-100 dark:bg-rose-900/30"
            />
          </div>
          <div className="col-span-1 bg-card rounded-xl">
            <StatCard
              title="Total Hours"
              value={`${data.totalHours}h`}
              subtitle="All projects"
              icon={Clock}
              iconClassName="bg-blue-100 dark:bg-blue-900/30"
            />
          </div>
          <div className="col-span-1 bg-card rounded-xl">
            <StatCard
              title="This Month"
              value={`${data.stats.monthlyHours}h`}
              subtitle="Target: 160h"
              icon={Calendar}
              iconClassName="bg-amber-100 dark:bg-amber-900/30"
            />
          </div>
          <div className="col-span-1 bg-card rounded-xl">
            <StatCard
              title="Total Earnings"
              value={`$${data.totalEarned.toFixed(2)}`}
              subtitle="All time"
              icon={CheckCircle2}
              iconClassName="bg-emerald-100 dark:bg-emerald-900/30"
            />
          </div>
        </div>
      </div>
    </>
  );
}
