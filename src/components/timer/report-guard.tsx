'use client';

/**
 * ReportGuard — Singleton Modal Controller
 *
 * This is the ONLY place in the entire app that renders the mandatory
 * post-session report Dialog. It lives in the root layout so it covers
 * every route, including /projects/:id.
 *
 * Why a singleton guard?
 * ──────────────────────
 * Before this refactor, two components each rendered their own <Dialog>
 * driven by the same `isPendingReport` flag:
 *   1. <ReportModal>  — mounted unconditionally in layout.tsx
 *   2. <ProjectWorkspace> — had an inline Dialog for /projects/:id routes
 *
 * On browser reload during PENDING_REPORT:
 *   • Zustand `persist` immediately restores isPendingReport = true from
 *     localStorage (synchronously, before any network call).
 *   • Both components mounted, both saw isPendingReport = true, both rendered
 *     a Dialog — resulting in stacked, overlapping modals.
 *   • usePathname() in the old ReportModal returns "/" on the first hydration
 *     frame, so the "/projects/" guard fired too late to prevent the flash.
 *
 * The fix:
 *   • A single `<ReportGuard>` in layout.tsx owns 100% of the modal rendering.
 *   • ProjectWorkspace drops its inline Dialog entirely.
 *   • apiRehydrate in useTimerStore is deduplicated with a singleton promise
 *     so concurrent callers never fire multiple GET /api/sessions requests.
 *   • Short sessions (<10 min) are still handled exclusively by TimerDisplay's
 *     amber overlay; the guard simply suppresses itself for those.
 */

import { Button } from '@/components/ui/button';
import { Editor } from '@/components/ui/editor';
import { useTimer } from '@/hooks/use-timer';
import { supabase } from '@/lib/supabase';
import { formatDuration } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle, Loader2, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

const SHORT_THRESHOLD = 10 * 60; // seconds — matches TimerDisplay
const DASHBOARD_SPRING = {
	type: 'spring',
	stiffness: 100,
	damping: 20,
} as const;

export function ReportGuard() {
	const [userId, setUserId] = useState<string | null>(null);

	// Resolve the authenticated user once, at the layout level.
	useEffect(() => {
		supabase.auth.getSession().then(({ data: { session } }) => {
			if (session?.user) setUserId(session.user.id);
		});

		const { data: listener } = supabase.auth.onAuthStateChange(
			(_event, session) => {
				setUserId(session?.user?.id ?? null);
			},
		);
		return () => listener.subscription.unsubscribe();
	}, []);

	const {
		isPendingReport,
		currentSession,
		elapsedSeconds,
		isLoading,
		error,
		submitReport,
	} = useTimer(userId);

	const [content, setContent] = useState('');
	const [textLength, setTextLength] = useState(0);
	const [submitSuccess, setSubmitSuccess] = useState(false);

	// Reset editor state whenever a new PENDING_REPORT session arrives
	// (e.g. user completes one report and immediately starts + stops another).
	const sessionId = currentSession?.id;
	useEffect(() => {
		setContent('');
		setTextLength(0);
		setSubmitSuccess(false);
	}, [sessionId]);

	const handleSubmit = useCallback(async () => {
		if (textLength < 50 || isLoading) return;
		const completed = await submitReport(content);
		if (completed) {
			setSubmitSuccess(true);
			setTimeout(() => setSubmitSuccess(false), 2000);
			setContent('');
			setTextLength(0);
		}
	}, [content, textLength, isLoading, submitReport]);

	// ── Guard conditions ──────────────────────────────────────────────────────

	// 1. Not pending a report — nothing to show.
	const hasPendingSession = isPendingReport && !!currentSession;

	// 2. Short session (<10 min): the amber overlay inside TimerDisplay handles
	//    this exclusively. Rendering here would stack two blocking UIs.
	const sessionDuration = currentSession?.durationSeconds ?? elapsedSeconds;
	const isShortSession = sessionDuration > 0 && sessionDuration < SHORT_THRESHOLD;
	const shouldShowModal = hasPendingSession && !isShortSession;

	// ─────────────────────────────────────────────────────────────────────────

	const charsNeeded = Math.max(0, 50 - textLength);
	const isSubmitDisabled = charsNeeded > 0 || isLoading;

	return (
		<AnimatePresence>
			{shouldShowModal && (
				<motion.div
					key="mandatory-report-modal"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={DASHBOARD_SPRING}
					className="fixed inset-0 z-90 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-[14px]"
					role="dialog"
					aria-modal="true"
					aria-label="Mandatory post-session report"
				>
					<motion.div
						initial={{ opacity: 0, scale: 0.96, y: 20 }}
						animate={{ opacity: 1, scale: 1, y: 0 }}
						exit={{ opacity: 0, scale: 0.97, y: 12 }}
						transition={DASHBOARD_SPRING}
						className="w-full max-w-2xl overflow-hidden rounded-xl border bg-card shadow-xl"
					>
						<div className="border-b bg-amber-500/10 p-6 dark:bg-amber-500/20 border-amber-200 dark:border-amber-500/30">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10">
									<motion.div
										animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
										transition={{
											duration: 1.3,
											repeat: Infinity,
											ease: 'easeInOut',
										}}
									>
										<AlertTriangle className="h-5 w-5 text-amber-500" />
									</motion.div>
								</div>
								<div>
									<h2 className="text-amber-700 dark:text-amber-400 text-lg font-semibold">
										Mandatory Post-Session Report
									</h2>
									<p className="text-sm text-amber-800/70 dark:text-amber-200/60">
										Duration: {formatDuration(elapsedSeconds)} — this window
										cannot be closed until a valid report is saved.
									</p>
								</div>
							</div>
						</div>

						<div className="space-y-4 p-6">
							<p className="text-sm text-muted-foreground">
								Detail the core objectives, tickets addressed, or milestones
								accomplished to finalise your timesheet (minimum 50
								characters).
							</p>

							<div className="min-h-[260px] rounded-xl overflow-hidden shadow-inner border border-input focus-within:ring-2 ring-primary/50 transition-shadow bg-background">
								<Editor
									value={content}
									onChange={(html, text) => {
										setContent(html);
										setTextLength(text.trim().length);
									}}
									placeholder="What did you accomplish in this session?"
									disabled={isLoading}
								/>
							</div>

							<div className="flex justify-between items-center text-xs">
								<span
									className={
										charsNeeded > 0
											? 'text-amber-600 font-medium'
											: 'text-emerald-500 font-medium'
									}
								>
									{textLength} / 50 characters minimum
								</span>
							</div>

							{error && <p className="text-xs text-destructive">{error}</p>}
						</div>

						<div className="flex items-center justify-between bg-muted/30 p-6 pt-4">
							<AnimatePresence mode="wait">
								{submitSuccess ? (
									<motion.div
										key="report-success"
										initial={{ opacity: 0, scale: 0.96 }}
										animate={{ opacity: 1, scale: 1 }}
										exit={{ opacity: 0, scale: 0.98 }}
										transition={DASHBOARD_SPRING}
										className="flex w-full items-center justify-center gap-2 py-2 text-emerald-600 dark:text-emerald-400 font-semibold"
									>
										<CheckCircle className="h-5 w-5" />
										Report Submitted Successfully!
									</motion.div>
								) : (
									<motion.div
										key="report-controls"
										initial={{ opacity: 0, y: 8 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: -8 }}
										transition={DASHBOARD_SPRING}
										className="flex w-full items-center justify-between gap-3"
									>
										<div className="text-sm font-medium text-muted-foreground">
											<strong
												className={
													charsNeeded === 0
														? 'text-emerald-500'
														: 'text-amber-600'
												}
											>
												{textLength}
											</strong>{' '}
											/ 50 character minimum threshold
										</div>
										<Button
											onClick={handleSubmit}
											disabled={isSubmitDisabled}
											className="gap-2 bg-amber-600 hover:bg-amber-700 text-white shadow-md transition-all active:scale-95 px-8"
										>
											{isLoading ? (
												<Loader2 className="h-4 w-4 animate-spin" />
											) : (
												<Send className="h-4 w-4" />
											)}
											{isLoading
												? 'Submitting…'
												: charsNeeded > 0
													? `Write ${charsNeeded} more characters`
													: 'Finalise & Save Timesheet'}
										</Button>
									</motion.div>
								)}
							</AnimatePresence>
						</div>
					</motion.div>
				</motion.div>
			)}
		</AnimatePresence>
	);
}
