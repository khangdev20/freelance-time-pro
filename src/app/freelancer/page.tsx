'use client';

import {
	EarningsMonthly,
	EarningsSession,
} from '@/components/dashboard/earnings-module';
import { IntegrationsModule } from '@/components/dashboard/integrations-module';
import { ProjectSelector } from '@/components/dashboard/project-selector';
import { RecentSessions } from '@/components/dashboard/recent-sessions';
import { StatCard } from '@/components/dashboard/stat-card';
import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import { WeeklyChart } from '@/components/dashboard/weekly-chart';
import { HeaderProfile } from '@/components/layout/header-profile';
import { supabase } from '@/lib/supabase';
import { formatCurrencyBreakdown } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import {
	BarChart3,
	Calendar,
	CheckCircle2,
	Clock,
	Loader2,
	Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

const DASHBOARD_SPRING = {
	type: 'spring',
	stiffness: 100,
	damping: 20,
} as const;

const bentoContainerVariants = {
	hidden: { opacity: 0 },
	visible: {
		opacity: 1,
		transition: {
			...DASHBOARD_SPRING,
			staggerChildren: 0.06,
			delayChildren: 0.08,
		},
	},
} as const;

const bentoItemVariants = {
	hidden: { opacity: 0, y: 18, scale: 0.98 },
	visible: {
		opacity: 1,
		y: 0,
		scale: 1,
		transition: DASHBOARD_SPRING,
	},
} as const;

export default function DashboardPage() {
	const [data, setData] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [externalUserId, setExternalUserId] = useState<string | null>(null);

	const fetchDashboardData = useCallback(async (uid: string) => {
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
	}, []);

	useEffect(() => {
		supabase.auth.getSession().then(({ data: { session } }) => {
			if (session?.user) {
				setExternalUserId(session.user.id);
			} else {
				setLoading(false);
			}
		});

		const { data: authListener } = supabase.auth.onAuthStateChange(
			(_event, session) => {
				if (session?.user) {
					setExternalUserId(session.user.id);
				} else {
					setExternalUserId(null);
					setData(null);
					setLoading(false);
				}
			},
		);

		return () => authListener.subscription.unsubscribe();
	}, []);

	useEffect(() => {
		if (!externalUserId) return;

		fetchDashboardData(externalUserId);

		const interval = setInterval(() => {
			fetchDashboardData(externalUserId);
		}, 5000);

		return () => clearInterval(interval);
	}, [externalUserId, fetchDashboardData]);

	if (loading || !data) {
		return (
			<div className="flex items-center justify-center min-h-[60vh]">
				<Loader2 className="h-8 w-8 animate-spin text-primary opacity-50" />
			</div>
		);
	}

	return (
		<>
			<div className="mx-auto max-w-7xl px-8 py-10">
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

				<AnimatePresence mode="wait">
					<motion.div
						key={`freelancer-dashboard-${externalUserId ?? 'guest'}`}
						initial="hidden"
						animate="visible"
						exit="hidden"
						variants={bentoContainerVariants}
						className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4"
					>
						{/* Active Assignments takes the full width and acts as the top section */}
						<motion.div
							variants={bentoItemVariants}
							layout
							layoutId="freelancer-bento-project-selector"
							className="col-span-1 min-w-0 md:col-span-2 lg:col-span-4"
						>
						<h2 className="mb-6 text-xl font-bold tracking-tight flex items-center gap-2">
							<CheckCircle2 className="h-5 w-5 text-primary" /> Your Active
							Projects
						</h2>
						<ProjectSelector projects={data.projects} loading={loading} />
						</motion.div>

						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 min-w-0 md:col-span-2 lg:col-span-4 mt-12"
						>
						<h2 className="mb-6 text-xl font-bold tracking-tight flex items-center gap-2">
							<BarChart3 className="h-5 w-5 text-primary" />
							Performance Overview
						</h2>
						</motion.div>

						{/* Performance Statistics - Earnings row */}
						<motion.div
							variants={bentoItemVariants}
							layout
							layoutId="freelancer-earnings-session"
							className="col-span-1 min-w-0 w-full h-full"
						>
						<EarningsSession
							totalsByCurrency={data.totalEarnedByCurrency}
							projects={data.projects}
						/>
						</motion.div>
						<motion.div
							variants={bentoItemVariants}
							layout
							layoutId="freelancer-earnings-monthly"
							className="col-span-1 min-w-0 w-full h-full"
						>
						<EarningsMonthly
							monthlyEarnedByCurrency={data.stats.monthlyEarnedByCurrency}
						/>
						</motion.div>

						{/* Timeline Chart taking 2 cols */}
						<motion.div
							variants={bentoItemVariants}
							layout
							layoutId="freelancer-weekly-chart"
							className="col-span-1 min-w-0 md:col-span-2 lg:col-span-2 w-full h-full"
						>
						<WeeklyChart
							weeklyData={data.weeklyDailyData}
							monthlyData={data.monthlyWeeklyData}
						/>
						</motion.div>

						{/* Recent Logs taking 2 cols, maybe spanning 2 rows if desired, but removed to prevent overlap */}
						<motion.div
							variants={bentoItemVariants}
							layout
							layoutId="freelancer-recent-sessions"
							className="col-span-1 min-w-0 md:col-span-2 lg:col-span-2 flex flex-col"
						>
						<RecentSessions sessions={data.recentLogs} />
						</motion.div>

						{/* Integrations */}
						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 min-w-0 md:col-span-2 lg:col-span-2 w-full h-full"
						>
						<IntegrationsModule />
						</motion.div>

						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 bg-card rounded-xl"
						>
						<StatCard
							title="This Week"
							value={`${data.stats.weeklyHours}h`}
							subtitle={`Target: 40h`}
							icon={Calendar}
							iconClassName="bg-violet-100 dark:bg-violet-900/30"
						/>
						</motion.div>
						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 bg-card rounded-xl"
						>
						<StatCard
							title="Completed"
							value={`${data.stats.completedSessionsCount}`}
							subtitle="All time sessions"
							icon={CheckCircle2}
							iconClassName="bg-teal-100 dark:bg-teal-900/30"
						/>
						</motion.div>
						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 bg-card rounded-xl"
						>
						<StatCard
							title="Avg Session"
							value={
								data.stats.completedSessionsCount > 0
									? `${Math.floor(
											data.totalHours / data.stats.completedSessionsCount,
									  )}h`
									: '0h'
							}
							subtitle="Lifetime"
							icon={Clock}
							iconClassName="bg-rose-100 dark:bg-rose-900/30"
						/>
						</motion.div>
						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 bg-card rounded-xl"
						>
						<StatCard
							title="Total Hours"
							value={`${data.totalHours}h`}
							subtitle="All projects"
							icon={Clock}
							iconClassName="bg-blue-100 dark:bg-blue-900/30"
						/>
						</motion.div>
						<motion.div
							variants={bentoItemVariants}
							layout
							className="col-span-1 bg-card rounded-xl"
						>
						<StatCard
							title="This Month"
							value={`${data.stats.monthlyHours}h`}
							subtitle="Target: 160h"
							icon={Calendar}
							iconClassName="bg-amber-100 dark:bg-amber-900/30"
						/>
						</motion.div>
						<motion.div
							variants={bentoItemVariants}
							layout
							layoutId="freelancer-total-earnings-card"
							className="col-span-1 bg-card rounded-xl"
						>
						<StatCard
							title="Total Earnings"
							value={formatCurrencyBreakdown(data.totalEarnedByCurrency)}
							subtitle="Grouped by project currency"
							icon={CheckCircle2}
							iconClassName="bg-emerald-100 dark:bg-emerald-900/30"
						/>
						</motion.div>
					</motion.div>
				</AnimatePresence>
			</div>
		</>
	);
}
