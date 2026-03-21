'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MotionCard } from '@/components/ui/motion-card';
import { useTimer } from '@/hooks/use-timer';
import { supabase } from '@/lib/supabase';
import { calculateCost, formatCurrency, formatDuration } from '@/lib/utils';
import type { FixedShiftDuration } from '@/types';
import { AnimatePresence, motion } from 'framer-motion';
import {
	AlertTriangle,
	Briefcase,
	Clock,
	Loader2,
	Play,
	Square,
	Timer,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const FIXED_SHIFTS: FixedShiftDuration[] = [2, 3, 4];
const SHORT_SESSION_THRESHOLD = 10 * 60; // 10 minutes in seconds
const DASHBOARD_SPRING = {
	type: 'spring',
	stiffness: 100,
	damping: 20,
} as const;

export function TimerDisplay({
	scopedProjectId,
}: {
	scopedProjectId?: string;
}) {
	const [userId, setUserId] = useState<string | null>(null);
	const [projects, setProjects] = useState<any[]>([]);
	const [selectedProjectId, setSelectedProjectId] = useState<string>(
		scopedProjectId || '',
	);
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
		discard,
		shortReview,
	} = useTimer(userId);

	// Short session modal state
	const [showShortModal, setShowShortModal] = useState(false);
	const [showStoppedBadge, setShowStoppedBadge] = useState(false);
	const [justification, setJustification] = useState('');
	const [shortReviewLoading, setShortReviewLoading] = useState(false);
	const [shortReviewError, setShortReviewError] = useState<string | null>(null);
	// ref set BEFORE stop() is called so isPendingReport-driven UIs know to suppress report editor
	const pendingShortRef = useRef(false);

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
			},
		);

		return () => {
			authListener.subscription.unsubscribe();
		};
	}, []);

	const fetchProjects = async (uid: string) => {
		try {
			const res = await fetch('/api/freelancer/projects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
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

	const selectedProject = projects.find((p) => p.id === selectedProjectId);
	const activeSessionProject = currentSession?.projectId
		? projects.find((p) => p.id === currentSession.projectId)
		: null;
	const displayCurrency =
		activeSessionProject?.currency || selectedProject?.currency || 'USD';

	useEffect(() => {
		if (isRunning && currentSession?.projectId) {
			const active = projects.find((p) => p.id === currentSession.projectId);
			setLiveRate(active?.hourlyRate || 0);
		} else {
			setLiveRate(selectedProject?.hourlyRate || 0);
		}
	}, [isRunning, currentSession?.projectId, selectedProject, projects]);

	useEffect(() => {
		if (!showStoppedBadge) return;
		const timeout = setTimeout(() => setShowStoppedBadge(false), 1200);
		return () => clearTimeout(timeout);
	}, [showStoppedBadge]);

	const handleStart = () => {
		if (!userId || !selectedProject) return;
		start(userId, selectedProject.id, selectedProject.orgId);
	};

	const handleStartFixed = (hours: FixedShiftDuration) => {
		if (!userId || !selectedProject) return;
		startFixed(userId, selectedProject.id, selectedProject.orgId, hours);
	};

	/** Intercept stop: short sessions get the amber modal; report editor is suppressed */
	const handleStop = async () => {
		setShowStoppedBadge(true);
		if (elapsedSeconds < SHORT_SESSION_THRESHOLD) {
			// !! Set ref BEFORE stop() so any isPendingReport-driven modals know to stay hidden
			pendingShortRef.current = true;
			setShowShortModal(true);
			await stop(); // stamps endTime/duration on server, flips to PENDING_REPORT
		} else {
			pendingShortRef.current = false;
			await stop();
		}
	};

	const handleDiscard = async () => {
		pendingShortRef.current = false;
		await discard();
		setShowShortModal(false);
		setJustification('');
		setShortReviewError(null);
	};

	const handleShortReview = async () => {
		if (!justification.trim() || justification.trim().length < 20) {
			setShortReviewError(
				'Please provide a justification of at least 20 characters.',
			);
			return;
		}
		setShortReviewLoading(true);
		setShortReviewError(null);
		const ok = await shortReview(justification.trim());
		setShortReviewLoading(false);
		if (ok) {
			pendingShortRef.current = false;
			setShowShortModal(false);
			setJustification('');
		} else {
			setShortReviewError('Failed to submit for review. Please try again.');
		}
	};

	const progress = fixedShiftTarget
		? Math.min((elapsedSeconds / fixedShiftTarget) * 100, 100)
		: null;

	const liveCost = calculateCost(elapsedSeconds, liveRate);

	return (
		<MotionCard
			className="relative overflow-hidden h-full border-primary/10 shadow-sm"
			hoverScale={1.01}
		>
			{isRunning && (
				<div className="absolute inset-x-0 top-0 h-1 bg-secondary">
					<motion.div
						className="h-full bg-primary"
						animate={{ width: progress ? `${progress}%` : '100%' }}
						transition={{ duration: 1, ease: 'linear' }}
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
									? 'Connecting\u2026'
									: isRunning
									? 'Session in progress'
									: isPendingReport
									? 'Report required'
									: 'Ready to start'}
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
								transition={DASHBOARD_SPRING}
								layoutId="timer-status-badge"
							>
								<Badge variant="success" className="shadow-sm px-2.5 py-0.5 border-0">
									<motion.span
										className="mr-1.5 h-2 w-2 rounded-full bg-success inline-block shadow-[0_0_8px_rgba(16,185,129,0.6)]"
										animate={{ scale: [1, 1.25, 1], opacity: [0.7, 1, 0.7] }}
										transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
									/>
									Running
								</Badge>
							</motion.div>
						)}
						{!isRunning && showStoppedBadge && (
							<motion.div
								key="stopped"
								initial={{ opacity: 0, scale: 0.9, y: 4 }}
								animate={{ opacity: 1, scale: 1, y: 0 }}
								exit={{ opacity: 0, scale: 0.92, y: -4 }}
								transition={DASHBOARD_SPRING}
								layoutId="timer-status-badge"
							>
								<Badge variant="secondary" className="shadow-sm px-2.5 py-0.5 border-0">
									Stopped
								</Badge>
							</motion.div>
						)}
						{isPendingReport && (
							<motion.div
								key="pending"
								initial={{ opacity: 0, scale: 0.8 }}
								animate={{ opacity: 1, scale: 1 }}
								exit={{ opacity: 0, scale: 0.8 }}
								transition={DASHBOARD_SPRING}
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
							animate={{ opacity: 1, height: 'auto' }}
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
									projects.map((p) => (
										<option key={p.id} value={p.id}>
											{p.name} (
											{formatCurrency(p.hourlyRate, p.currency || 'USD')}/hr)
										</option>
									))
								)}
							</select>
						</motion.div>
					)}
				</AnimatePresence>

				{(isRunning || isPendingReport) && currentSession?.projectId && (
					<div className="mb-2 text-center text-sm font-medium text-muted-foreground flex items-center justify-center gap-1">
						<Briefcase className="h-4 w-4" />
						{projects.find((p) => p.id === currentSession.projectId)?.name ||
							'Active Project'}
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
							{formatCurrency(liveCost, displayCurrency)}
						</motion.p>
					)}

					{fixedShiftTarget && (
						<p className="mt-2 text-sm text-muted-foreground bg-secondary px-3 py-1 rounded-full">
							Target: {formatDuration(fixedShiftTarget)}
						</p>
					)}

					{error && (
						<p className="mt-2 text-xs text-destructive bg-destructive/10 px-2 py-1 rounded">
							{error}
						</p>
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
							transition={DASHBOARD_SPRING}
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
								transition={DASHBOARD_SPRING}
							>
								<Button
									onClick={handleStop}
									variant="destructive"
									size="xl"
									className="w-full text-base group"
									disabled={isLoading}
								>
									{isLoading ? (
										<Loader2 className="h-5 w-5 animate-spin mx-auto text-destructive-foreground" />
									) : (
										<>
											<Square
												className="h-5 w-5 mr-2 group-hover:scale-110 transition-transform"
												fill="currentColor"
											/>
											Stop Session
										</>
									)}
								</Button>
							</motion.div>
						)}
					</AnimatePresence>
				</div>
			</div>

			{/* ── Short Session Modal (amber warning) ── */}
			<AnimatePresence>
				{showShortModal && (
					<motion.div
						key="short-modal"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={DASHBOARD_SPRING}
						className="absolute inset-0 z-20 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-[inherit]"
					>
						<motion.div
							initial={{ scale: 0.92, y: 16 }}
							animate={{ scale: 1, y: 0 }}
							exit={{ scale: 0.92, y: 16 }}
							transition={DASHBOARD_SPRING}
							className="mx-4 w-full max-w-sm rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700 shadow-xl p-5"
						>
							{/* Header */}
							<div className="flex items-center gap-2 mb-3">
								<div className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center shrink-0">
									<AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
								</div>
								<div>
									<h3 className="text-sm font-bold text-amber-900 dark:text-amber-100">
										Short Session Detected
									</h3>
									<p className="text-[11px] text-amber-700 dark:text-amber-300">
										This session is under 10 minutes (
										{Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s)
									</p>
								</div>
							</div>

							<p className="text-xs text-amber-800 dark:text-amber-200 mb-4 leading-relaxed">
								Short sessions are flagged for additional review. Discard it (it
								will <strong>not</strong> be saved or paid), or provide a
								justification to send it for manual org approval.
							</p>

							{/* Justification input */}
							<div className="mb-3">
								<label className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 mb-1 block">
									Justification (required to submit)
								</label>
								<textarea
									rows={2}
									placeholder="e.g. Emergency bug fix, Quick config update…"
									value={justification}
									onChange={(e) => {
										setJustification(e.target.value);
										setShortReviewError(null);
									}}
									className="w-full resize-none rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-amber-950/60 px-3 py-2 text-xs text-foreground placeholder:text-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
								/>
								{shortReviewError && (
									<p className="text-[10px] text-red-600 mt-1">
										{shortReviewError}
									</p>
								)}
							</div>

							{/* Actions */}
							<div className="flex gap-2">
								<Button
									variant="ghost"
									size="sm"
									className="flex-1 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-xs"
									onClick={handleDiscard}
									disabled={shortReviewLoading}
								>
									Discard Session
								</Button>
								<Button
									size="sm"
									className="flex-1 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
									onClick={handleShortReview}
									disabled={
										shortReviewLoading || justification.trim().length < 20
									}
								>
									{shortReviewLoading ? (
										<Loader2 className="h-3.5 w-3.5 animate-spin" />
									) : (
										'Send for Review'
									)}
								</Button>
							</div>
						</motion.div>
					</motion.div>
				)}
			</AnimatePresence>
		</MotionCard>
	);
}
