'use client';

import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import { HeaderProfile } from '@/components/layout/header-profile';
import { TimerDisplay } from '@/components/timer/timer-display';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { MotionCard } from '@/components/ui/motion-card';
import { useTimer } from '@/hooks/use-timer';
import { supabase } from '@/lib/supabase';
import { formatCurrency, formatDuration } from '@/lib/utils';
import {
	AlertTriangle,
	ArrowLeft,
	CalendarDays,
	Clock,
	DollarSign,
	FileText,
	Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

/**
 * ProjectWorkspace
 *
 * NOTE: This component no longer owns the mandatory post-session report Dialog.
 * That responsibility has been fully moved to <ReportGuard> in layout.tsx —
 * the single authoritative modal that covers every route, including this one.
 *
 * The inline Dialog that used to live here was the root cause of the
 * "double modal on reload" bug: both <ReportModal> (root layout) and this
 * component saw isPendingReport = true simultaneously and each rendered their
 * own Dialog, resulting in stacked overlapping modals.
 */
export function ProjectWorkspace({ projectId }: { projectId: string }) {
	const [loading, setLoading] = useState(true);
	const [data, setData] = useState<{ project: any; stats: any } | null>(null);
	const [error, setError] = useState('');
	const [userId, setUserId] = useState<string | null>(null);
	const [viewingReason, setViewingReason] = useState<{
		id: string;
		reason: string;
	} | null>(null);

	// Still subscribe to useTimer so the TimerDisplay child within this page
	// gets a rehydrate call. The singleton dedup in useTimerStore ensures this
	// fires only one network request even if layout.tsx also called it.
	useTimer(userId);

	useEffect(() => {
		supabase.auth.getSession().then(({ data: { session } }) => {
			if (session?.user) {
				setUserId(session.user.id);
			} else {
				setError('Unauthorized');
				setLoading(false);
			}
		});

		const { data: authListener } = supabase.auth.onAuthStateChange(
			(_event, session) => {
				if (session?.user) setUserId(session.user.id);
			},
		);

		return () => authListener.subscription.unsubscribe();
	}, [projectId]);

	useEffect(() => {
		if (!userId) return;

		fetchProjectData(userId);
		const interval = setInterval(() => {
			fetchProjectData(userId);
		}, 5000);

		return () => clearInterval(interval);
	}, [projectId, userId]);

	const fetchProjectData = async (uid: string) => {
		try {
			const res = await fetch(`/api/freelancer/projects/${projectId}`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId: uid }),
			});
			if (res.ok) {
				setData(await res.json());
			} else {
				setError('Project not found or unauthorized bounds');
			}
		} catch (err) {
			console.error(err);
			setError('Failed to fetch project workspace data');
		} finally {
			setLoading(false);
		}
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center min-h-[60vh]">
				<Loader2 className="h-8 w-8 animate-spin text-primary opacity-50" />
			</div>
		);
	}

	if (error || !data) {
		return (
			<div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
				<AlertTriangle className="h-12 w-12 text-destructive mb-4" />
				<h2 className="text-xl font-bold mb-2">Workspace Unavailable</h2>
				<p className="text-muted-foreground">{error}</p>
				<Link href="/">
					<Button variant="outline" className="mt-6">
						<ArrowLeft className="h-4 w-4 mr-2" /> Return to Dashboard
					</Button>
				</Link>
			</div>
		);
	}

	const projectCurrency = data.project.currency || 'USD';

	return (
		<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
			{/* Dynamic Header */}
			<header className="mb-8 flex items-center justify-between">
				<div className="min-w-0">
					<Link
						href="/"
						className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-4 transition-colors"
					>
						<ArrowLeft className="mr-2 h-4 w-4" /> Back to assignments
					</Link>
					<div className="flex min-w-0 items-center gap-3">
						<h1 className="min-w-0 wrap-break-word text-3xl font-bold tracking-tight text-foreground">
							{data.project.name}
						</h1>
						<span className="bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-semibold border border-primary/20">
							{formatCurrency(data.project.hourlyRate, projectCurrency)}/hr
						</span>
					</div>
					<p className="mt-2 text-sm text-muted-foreground flex items-center gap-1.5 font-medium">
						Project contract mapping via{' '}
						<strong className="text-foreground">{data.project.orgName}</strong>
						<span className="text-muted-foreground/30 px-1">•</span>
						Started{' '}
						{data.project.createdAt
							? new Intl.DateTimeFormat('en-US', {
									month: 'short',
									day: 'numeric',
									year: 'numeric',
							  }).format(new Date(data.project.createdAt))
							: 'Unknown'}
					</p>
				</div>

				<div className="flex items-center gap-3">
					<ThemeToggle />
					<HeaderProfile />
				</div>
			</header>

			{/* Primary Bento Grid Layout */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:grid-cols-4">
				{/* Core Timer Widget */}
				<div className="col-span-1 min-w-0 md:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[400px]">
					<TimerDisplay scopedProjectId={projectId} />
				</div>

				{/* Small Statistics Widgets */}
				<MotionCard
					hoverScale={1}
					className="p-6 col-span-1 min-w-0 border-border/60 shadow-sm flex flex-col justify-center"
				>
					<div className="flex items-center justify-between space-y-0 pb-3">
						<h3 className="tracking-tight text-sm font-medium">
							Total Hours Worked
						</h3>
						<Clock className="h-4 w-4 text-muted-foreground" />
					</div>
					<div>
						<div className="text-3xl font-bold tabular-nums text-primary">
							{data.stats.totalHours}
							<span className="text-xl text-muted-foreground font-medium ml-1">
								hrs
							</span>
						</div>
						<p className="text-xs text-muted-foreground mt-1">
							Logged on `{data.project.name}` exclusively
						</p>
					</div>
				</MotionCard>

				<MotionCard
					hoverScale={1}
					className="p-6 col-span-1 min-w-0 border-border/60 shadow-sm flex flex-col justify-center"
				>
					<div className="flex items-center justify-between space-y-0 pb-3">
						<h3 className="tracking-tight text-sm font-medium">
							Total Project Earnings
						</h3>
						<DollarSign className="h-4 w-4 text-emerald-500" />
					</div>
					<div>
						<div className="text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
							{formatCurrency(data.stats.totalEarned, projectCurrency)}
						</div>
						<p className="text-xs text-muted-foreground mt-1">
							Calculated via fixed assignment rate
						</p>
					</div>
				</MotionCard>

				<MotionCard
					hoverScale={1}
					className="p-6 col-span-1 min-w-0 border-border/60 shadow-sm flex flex-col justify-center"
				>
					<div className="flex items-center justify-between space-y-0 pb-3">
						<h3 className="tracking-tight text-sm font-medium">Project Rate</h3>
						<DollarSign className="h-4 w-4 text-primary" />
					</div>
					<div>
						<div className="text-3xl font-bold tabular-nums text-primary">
							{formatCurrency(data.project.hourlyRate, projectCurrency)}
							<span className="text-lg text-muted-foreground font-medium ml-1">
								/hr
							</span>
						</div>
						<p className="text-xs text-muted-foreground mt-1">
							Specific billing rate for this active engagement
						</p>
					</div>
				</MotionCard>

				<MotionCard
					hoverScale={1}
					className="p-6 col-span-1 min-w-0 md:col-span-2 lg:col-span-2 border-border/60 shadow-sm flex flex-col justify-center"
				>
					<div className="flex items-center justify-between space-y-0 pb-3">
						<h3 className="tracking-tight text-sm font-medium">
							Last Session Details
						</h3>
						<CalendarDays className="h-4 w-4 text-muted-foreground" />
					</div>
					<div>
						{data.stats.lastSessionDate ? (
							<>
								<div className="text-xl font-semibold tabular-nums text-foreground">
									{new Intl.DateTimeFormat('en-US', {
										day: 'numeric',
										month: 'short',
										year: 'numeric',
										hour: 'numeric',
										minute: 'numeric',
									}).format(new Date(data.stats.lastSessionDate))}
								</div>
								<p className="text-sm font-medium text-primary mt-1 flex items-center gap-1.5">
									<Clock className="h-3.5 w-3.5" />
									{formatDuration(data.stats.lastSessionDuration || 0)} duration
									mapped
								</p>
							</>
						) : (
							<div className="text-muted-foreground text-sm flex items-center gap-2">
								<AlertTriangle className="h-4 w-4 opacity-70" /> No completed
								historical execution logs found.
							</div>
						)}
					</div>
				</MotionCard>

				{/* Detailed Logs Widget */}
				<div className="col-span-1 min-w-0 md:col-span-3 lg:col-span-4 mt-2">
					<MotionCard className="p-0 border-border/60 overflow-hidden shadow-sm">
						<div className="px-6 py-4 flex items-center justify-between border-b bg-card">
							<div className="flex items-center gap-2">
								<FileText className="h-5 w-5 text-muted-foreground" />
								<h3 className="text-lg font-bold tracking-tight text-foreground">
									Detailed Logs
								</h3>
							</div>
						</div>
						<div className="p-0 overflow-x-auto">
							<table className="w-full text-xs text-left text-muted-foreground">
								<thead className="border-b bg-secondary/50 font-semibold text-foreground">
									<tr>
										<th className="px-6 py-3 shrink-0">Session Date</th>
										<th className="px-6 py-3 w-1/2">Activity Report</th>
										<th className="px-6 py-3">Duration</th>
										<th className="px-6 py-3 text-right">Earnings</th>
									</tr>
								</thead>
								<tbody className="divide-y">
									{data.project.workSessions?.length > 0 ? (
										data.project.workSessions.map((session: any) => {
											const isRejected = session.status === 'REJECTED';
											const isPendingReview =
												session.status === 'PENDING_REVIEW';
											return (
												<tr
													key={session.id}
													className={`transition-colors ${
														isRejected
															? 'bg-red-100/30 dark:bg-red-950/20 hover:bg-red-100/50 dark:hover:bg-red-950/40 cursor-pointer'
															: isPendingReview
															? 'bg-amber-100/30 dark:bg-amber-950/20 hover:bg-amber-100/50 dark:hover:bg-amber-950/40'
															: 'hover:bg-muted/50'
													}`}
													onClick={
														isRejected
															? () =>
																	setViewingReason({
																		id: session.id,
																		reason:
																			session.rejectionReason ||
																			'No specific reason provided.',
																	})
															: undefined
													}
												>
													<td className="px-6 py-4 font-medium text-foreground tabular-nums">
														{new Intl.DateTimeFormat('en-US', {
															month: 'short',
															day: 'numeric',
															year: 'numeric',
														}).format(new Date(session.startTime))}
														{isRejected && (
															<span className="ml-2 inline-flex items-center rounded-full bg-red-100 dark:bg-red-900/30 px-2 py-0.5 text-[10px] font-medium text-red-800 dark:text-red-300 ring-1 ring-inset ring-red-600/20">
																Rejected
															</span>
														)}
														{isPendingReview && (
															<span className="ml-2 inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300 ring-1 ring-inset ring-amber-600/20">
																Short Session · Pending
															</span>
														)}
													</td>
													<td
														className="px-6 py-4 truncate max-w-sm"
														title={session.reportContent?.replace(
															/<[^>]*>?/gm,
															'',
														)}
													>
														{isRejected ? (
															<span className="text-red-600 dark:text-red-400 font-medium flex items-center gap-1.5">
																<AlertTriangle className="w-3 h-3" /> Click to
																view rejection reason
															</span>
														) : isPendingReview ? (
															<span className="text-amber-700 dark:text-amber-300 font-medium">
																Awaiting organisation approval for this short
																session.
															</span>
														) : session.reportContent ? (
															session.reportContent.replace(/<[^>]*>?/gm, '')
														) : (
															'No detailed report provided.'
														)}
													</td>
													<td className="px-6 py-4 tabular-nums text-muted-foreground">
														{formatDuration(session.durationSeconds || 0)}
													</td>
													<td
														className={`px-6 py-4 text-right font-semibold tabular-nums ${
															isRejected
																? 'line-through text-muted-foreground opacity-50'
																: isPendingReview
																? 'text-amber-700 dark:text-amber-300'
																: 'text-emerald-600 dark:text-emerald-500'
														}`}
													>
														+
														{formatCurrency(
															session.localAmount ?? session.baseAmount ?? 0,
															session.localCurrencyCode || projectCurrency,
														)}
													</td>
												</tr>
											);
										})
									) : (
										<tr>
											<td
												colSpan={4}
												className="px-6 py-8 text-center text-muted-foreground"
											>
												No detailed logs found for this project yet.
											</td>
										</tr>
									)}
								</tbody>
							</table>
						</div>
					</MotionCard>
				</div>
			</div>

			{/* Rejection reason viewer */}
			<Dialog
				open={!!viewingReason}
				onOpenChange={(open) => !open && setViewingReason(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-500">
							<AlertTriangle className="h-5 w-5" />
							Session Rejected
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<p className="text-sm font-medium text-foreground mb-2">
							Rejection Reason Provided:
						</p>
						<div className="bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200 p-4 rounded-md text-sm border border-red-100 dark:border-red-900/50 min-h-[100px] whitespace-pre-wrap">
							{viewingReason?.reason}
						</div>
					</DialogBody>
					<DialogFooter className="flex justify-end">
						<Button variant="outline" onClick={() => setViewingReason(null)}>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
