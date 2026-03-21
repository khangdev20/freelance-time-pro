'use client';

import { Badge } from '@/components/ui/badge';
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
import { formatCurrency, formatDuration } from '@/lib/utils';
import type { SessionStatus } from '@/types';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Clock, FileText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface SessionItem {
	id: string;
	date: string;
	duration: number;
	status: SessionStatus;
	report: string | null;
	rejectionReason?: string | null;
	earnings: number;
	currency: string;
	projectName: string;
}

const DEMO_SESSIONS: SessionItem[] = [
	{
		id: '1',
		date: 'Today, 2:30 PM',
		duration: 7200,
		status: 'COMPLETED',
		report:
			'Implemented user authentication flow with JWT tokens and session management.',
		earnings: 150.0,
		currency: 'USD',
		projectName: 'Website Redesign',
	},
	{
		id: '2',
		date: 'Today, 10:00 AM',
		duration: 10800,
		status: 'COMPLETED',
		report: 'Database schema design and migration setup for new features.',
		earnings: 225.0,
		currency: 'USD',
		projectName: 'API Middleware',
	},
	{
		id: '3',
		date: 'Yesterday, 3:15 PM',
		duration: 5400,
		status: 'COMPLETED',
		report: 'Fixed responsive layout issues on the dashboard view.',
		earnings: 112.5,
		currency: 'USD',
		projectName: 'Website Redesign',
	},
	{
		id: '4',
		date: 'Yesterday, 9:00 AM',
		duration: 14400,
		status: 'COMPLETED',
		report: 'API endpoint development for work session management.',
		earnings: 300.0,
		currency: 'USD',
		projectName: 'API Middleware',
	},
	{
		id: '5',
		date: 'Mar 17, 1:45 PM',
		duration: 9000,
		status: 'COMPLETED',
		report:
			'Configured CI/CD pipeline and deployment scripts for staging environment.',
		earnings: 187.5,
		currency: 'USD',
		projectName: 'DevOps Audit',
	},
];

const statusConfig: Record<
	SessionStatus,
	{
		label: string;
		variant: 'success' | 'warning' | 'secondary' | 'destructive';
		icon: typeof CheckCircle2;
	}
> = {
	COMPLETED: { label: 'Approved', variant: 'success', icon: CheckCircle2 },
	PENDING_REPORT: { label: 'Pending', variant: 'warning', icon: AlertCircle },
	PENDING_REVIEW: { label: 'Short Session · Pending', variant: 'warning', icon: AlertCircle },
	RUNNING: { label: 'Running', variant: 'secondary', icon: Clock },
	REJECTED: { label: 'Rejected', variant: 'destructive', icon: AlertCircle },
};

const DASHBOARD_SPRING = {
	type: 'spring',
	stiffness: 100,
	damping: 20,
} as const;

export function RecentSessions({ sessions = [] }: { sessions: any[] }) {
	const [selectedRejected, setSelectedRejected] = useState<SessionItem | null>(
		null,
	);
	const [recentlyApproved, setRecentlyApproved] = useState<Record<string, boolean>>({});
	const prevStatusesRef = useRef<Record<string, SessionStatus>>({});

	useEffect(() => {
		const nextStatuses: Record<string, SessionStatus> = {};
		const promotedToApproved: string[] = [];

		for (const session of sessions as SessionItem[]) {
			const prev = prevStatusesRef.current[session.id];
			if (prev === 'PENDING_REVIEW' && session.status === 'COMPLETED') {
				promotedToApproved.push(session.id);
			}
			nextStatuses[session.id] = session.status;
		}

		prevStatusesRef.current = nextStatuses;

		if (promotedToApproved.length === 0) return;

		setRecentlyApproved((prev) => {
			const next = { ...prev };
			for (const id of promotedToApproved) next[id] = true;
			return next;
		});

		const timeout = setTimeout(() => {
			setRecentlyApproved((prev) => {
				const next = { ...prev };
				for (const id of promotedToApproved) delete next[id];
				return next;
			});
		}, 1200);

		return () => clearTimeout(timeout);
	}, [sessions]);

	return (
		<>
			<MotionCard hoverScale={1} className="h-full">
				<div className="flex flex-col space-y-1.5 p-6">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent">
								<Clock className="h-5 w-5 text-accent-foreground" />
							</div>
							<div>
								<div className="font-semibold leading-none tracking-tight text-lg">
									Recent Activity
								</div>
								<p className="text-sm text-muted-foreground mt-1">
									Last {sessions.length} work sessions
								</p>
							</div>
						</div>
						<Badge variant="secondary">{sessions.length} sessions</Badge>
					</div>
				</div>

				<div className="px-6 pb-6">
					<div className="space-y-3">
						{sessions.map((session: SessionItem, i) => {
							const config =
								statusConfig[session.status as SessionStatus] ||
								statusConfig['COMPLETED'];
							const StatusIcon = config.icon;
							const isRejected = session.status === 'REJECTED';
							const isPendingReview = session.status === 'PENDING_REVIEW';
							const isJustApproved = !!recentlyApproved[session.id];
							return (
								<motion.div
									key={session.id}
									initial={{ opacity: 0, y: 8 }}
									animate={{
										opacity: 1,
										y: 0,
										scale: isJustApproved ? [1, 1.015, 1] : 1,
									}}
									transition={{ ...DASHBOARD_SPRING, delay: i * 0.05 }}
									onClick={
										isRejected ? () => setSelectedRejected(session) : undefined
									}
									className={`relative flex items-start gap-4 rounded-xl border p-4 transition-colors ${
										isRejected
											? 'cursor-pointer border-red-300/60 bg-red-50/70 hover:bg-red-100/80 dark:border-red-900/70 dark:bg-red-950/25 dark:hover:bg-red-950/35'
											: isPendingReview
												? 'border-amber-300/70 bg-amber-50/70 hover:bg-amber-100/70 dark:border-amber-900/60 dark:bg-amber-950/20 dark:hover:bg-amber-950/35'
											: 'border-border/50 hover:bg-accent/50'
									} ${isJustApproved ? 'ring-1 ring-emerald-400/50 bg-emerald-50/70 dark:bg-emerald-950/25' : ''}`}
								>
									<span
										className={`absolute right-3 top-3 h-2 w-2 rounded-full ${
											isRejected ? 'bg-red-500' : isPendingReview ? 'bg-amber-500' : 'bg-emerald-500/80'
										}`}
									/>
									<div
										className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
											isRejected
												? 'bg-red-100 dark:bg-red-900/40'
												: isPendingReview
													? 'bg-amber-100 dark:bg-amber-900/35'
												: 'bg-success/10'
										}`}
									>
										<StatusIcon
											className={`h-4 w-4 ${
												isRejected
													? 'text-red-600 dark:text-red-400'
													: isPendingReview
														? 'text-amber-600 dark:text-amber-400'
													: 'text-success'
											}`}
										/>
									</div>
									<div
										className={`min-w-0 flex-1 ${
											isRejected ? 'opacity-95' : ''
										}`}
									>
										<div className="flex items-center justify-between gap-2">
											<div className="flex items-center gap-2">
												<p className="text-sm font-medium">{session.date}</p>
												<Badge
													variant="outline"
													className="text-[10px] px-1.5 py-0 h-4 border-primary/20 bg-primary/5 text-primary"
												>
													{session.projectName}
												</Badge>
											</div>
											<div className="flex items-center gap-2">
												<span
													className={`text-sm font-semibold tabular-nums ${
														isRejected
															? 'text-muted-foreground line-through'
															: isPendingReview
																? 'text-amber-700 dark:text-amber-300'
															: ''
													}`}
												>
													{formatCurrency(session.earnings, session.currency)}
												</span>
												<Badge variant={config.variant}>{config.label}</Badge>
											</div>
										</div>
										{session.report && (
											<p
												className={`mt-1.5 flex items-start gap-1.5 text-sm ${
													isRejected
														? 'text-red-700 dark:text-red-300'
														: isPendingReview
															? 'text-amber-700 dark:text-amber-300'
														: 'text-muted-foreground'
												}`}
											>
												<FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
												<span className="line-clamp-1">
													{isRejected
														? 'Rejected: click to view organisation feedback.'
														: isPendingReview
															? 'Short session submitted for organisation approval.'
														: session.report}
												</span>
											</p>
										)}
										<p className="mt-1 text-xs font-medium text-muted-foreground/70 tabular-nums">
											{formatDuration(session.duration)}
										</p>
									</div>
								</motion.div>
							);
						})}
					</div>
				</div>
			</MotionCard>

			<Dialog
				open={!!selectedRejected}
				onOpenChange={(open) => !open && setSelectedRejected(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="text-red-600 dark:text-red-400">
							Rejected Session Feedback
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200">
							{selectedRejected?.rejectionReason?.trim() ||
								'No rejection reason was provided by the organisation.'}
						</div>
					</DialogBody>
					<DialogFooter>
						<Button variant="outline" onClick={() => setSelectedRejected(null)}>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
