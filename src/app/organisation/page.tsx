'use client';

import { getUserRole } from '@/app/actions';
import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import { HeaderProfile } from '@/components/layout/header-profile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Editor } from '@/components/ui/editor';
import { Input } from '@/components/ui/input';
import { syncUserToDatabase } from '@/lib/auth-sync';
import { supabase } from '@/lib/supabase';
import { formatCurrency, formatDuration } from '@/lib/utils';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
	AlertTriangle,
	ArrowRight,
	Building,
	Check,
	Clock,
	DollarSign,
	Eye,
	FileText,
	Loader2,
	Mail,
	MessageSquare,
	MoreHorizontal,
	Plus,
	Users,
	X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
	approveSession,
	createProject,
	generateInviteLink,
	getOrgData,
	rejectSession,
} from './actions';

export default function OrganisationDashboard() {
	const ACTION_MENU_WIDTH = 196;
	const ACTION_MENU_HEIGHT = 160;

	const router = useRouter();
	const prefersReducedMotion = useReducedMotion();
	const dropdownTransition = prefersReducedMotion
		? ({ type: 'tween', duration: 0.01, ease: 'linear' } as const)
		: ({
				type: 'tween',
				duration: 0.16,
				ease: [0.23, 1, 0.32, 1] as const,
		  } as const);
	const dropdownExitTransition = prefersReducedMotion
		? ({ type: 'tween', duration: 0.01, ease: 'linear' } as const)
		: ({ type: 'tween', duration: 0.1, ease: 'easeOut' } as const);
	const detailsBackdropTransition = prefersReducedMotion
		? ({ type: 'tween', duration: 0.01, ease: 'linear' } as const)
		: ({ type: 'tween', duration: 0.2, ease: 'easeOut' } as const);
	const detailsContentEnterTransition = prefersReducedMotion
		? ({ type: 'tween', duration: 0.01, ease: 'linear' } as const)
		: ({ type: 'spring', stiffness: 300, damping: 30, mass: 0.8 } as const);
	const detailsContentExitTransition = prefersReducedMotion
		? ({ type: 'tween', duration: 0.01, ease: 'linear' } as const)
		: ({ type: 'tween', duration: 0.1, ease: 'easeOut' } as const);
	const [user, setUser] = useState<any>(null);
	const [org, setOrg] = useState<any>(null);
	const [loading, setLoading] = useState(true);

	// New Project Form
	const [projectName, setProjectName] = useState('');
	const [projectDesc, setProjectDesc] = useState('');
	const [budgetLimit, setBudgetLimit] = useState<number | ''>('');
	const [projectCurrency, setProjectCurrency] = useState<'USD' | 'EUR' | 'VND'>(
		'USD',
	);
	const [isCreatingProject, setIsCreatingProject] = useState(false);
	const [isCreatingProjectPending, setIsCreatingProjectPending] =
		useState(false);
	const [createProjectError, setCreateProjectError] = useState<string | null>(
		null,
	);

	// Invite Form
	const [inviteEmail, setInviteEmail] = useState('');
	const [hourlyRate, setHourlyRate] = useState<number | ''>('');
	const [inviteProject, setInviteProject] = useState<string | null>(null);
	const [inviteError, setInviteError] = useState<string | null>(null);
	const [generatedLink, setGeneratedLink] = useState<string | null>(null);

	// Reject Session Form
	const [rejectingSession, setRejectingSession] = useState<string | null>(null);
	const [rejectReason, setRejectReason] = useState('');
	const [isRejecting, setIsRejecting] = useState(false);
	const [viewingReason, setViewingReason] = useState<{
		id: string;
		reason: string;
	} | null>(null);
	const [viewingJustification, setViewingJustification] = useState<{
		id: string;
		note: string;
	} | null>(null);
	const [viewingDetails, setViewingDetails] = useState<{
		id: string;
		content: string;
		sourceLabel: string;
	} | null>(null);
	const [actionMenu, setActionMenu] = useState<{
		sessionId: string;
		top: number;
		left: number;
	} | null>(null);
	const [approvingSession, setApprovingSession] = useState<string | null>(null);
	const [recentlyApprovedSessionId, setRecentlyApprovedSessionId] = useState<
		string | null
	>(null);
	const actionMenuRef = useRef<HTMLDivElement | null>(null);
	const actionTriggerRefs = useRef<Record<string, HTMLButtonElement | null>>(
		{},
	);

	useEffect(() => {
		supabase.auth.getSession().then(async ({ data: { session } }) => {
			if (!session?.user) {
				setLoading(false);
				router.push('/login');
				return;
			}

			setUser(session.user);

			let role = await getUserRole(session.user.id);

			if (!role) {
				// DB record is missing – perform an application-level upsert then retry.
				const metadataFullName =
					session.user.user_metadata?.full_name ||
					session.user.user_metadata?.name ||
					null;

				const syncResult = await syncUserToDatabase({
					accessToken: session.access_token,
					role: session.user.user_metadata?.role || 'Freelancer',
					fullName: metadataFullName,
					companyName: session.user.user_metadata?.company_name,
				});

				if (!syncResult.ok) {
					console.error('[Organisation Boot Sync Error]:', syncResult.error);
				}

				role = await getUserRole(session.user.id);
			}

			if (!role || role.toLowerCase() !== 'organisation') {
				router.push('/freelancer');
				return;
			}

			const orgData = await getOrgData(session.user.id);
			setOrg(orgData);
			setLoading(false);
		});
	}, [router]);

	const refreshOrg = async () => {
		if (!user) return;
		const freshOrg = await getOrgData(user.id);
		setOrg(freshOrg);
	};

	const handleCreateProject = async (e: React.FormEvent) => {
		e.preventDefault();
		setCreateProjectError(null);

		const normalizedName = projectName.trim();
		const normalizedBudget = Number(budgetLimit);

		if (!normalizedName) {
			setCreateProjectError('Project name is required.');
			return;
		}
		if (!Number.isFinite(normalizedBudget) || normalizedBudget <= 0) {
			setCreateProjectError('Total budget must be a number greater than 0.');
			return;
		}

		setIsCreatingProjectPending(true);
		try {
			await createProject(
				org.id,
				normalizedName,
				projectDesc.trim(),
				normalizedBudget,
				projectCurrency,
			);
			setProjectName('');
			setProjectDesc('');
			setBudgetLimit('');
			setProjectCurrency('USD');
			setIsCreatingProject(false);
			await refreshOrg();
		} catch (err) {
			setCreateProjectError('Failed to create project. Please try again.');
		} finally {
			setIsCreatingProjectPending(false);
		}
	};

	const handleInvite = async (projectId: string, e: React.FormEvent) => {
		e.preventDefault();
		setInviteError(null);
		setGeneratedLink(null);
		if (!hourlyRate || !inviteEmail) return;

		const res = await generateInviteLink(
			projectId,
			inviteEmail,
			Number(hourlyRate),
		);
		if ('error' in res && res.error) {
			setInviteError(res.error);
		} else if ('token' in res) {
			const origin =
				typeof window !== 'undefined' ? window.location.origin : '';
			setGeneratedLink(`${origin}/join?token=${res.token}`);
			setHourlyRate('');
			setInviteEmail('');
			await refreshOrg();
		}
	};

	const handleReject = async () => {
		if (!rejectingSession || !rejectReason || !user?.id) return;
		setIsRejecting(true);
		const result = await rejectSession(rejectingSession, rejectReason, user.id);
		if (!result || 'error' in result) {
			const message =
				result && 'error' in result
					? result.error
					: 'Failed to reject session.';
			alert(message);
			setIsRejecting(false);
			return;
		}

		// Optimistic update: flip the session status + attach reason immediately in local state
		// so the badge and strikethrough update before the server re-fetch completes.
		const rejectedId = rejectingSession;
		const rejectedReason = rejectReason;
		setOrg((prev: any) => {
			if (!prev) return prev;
			return {
				...prev,
				projects: prev.projects.map((p: any) => ({
					...p,
					workSessions: p.workSessions.map((s: any) =>
						s.id === rejectedId
							? { ...s, status: 'REJECTED', rejectionReason: rejectedReason }
							: s,
					),
				})),
			};
		});

		setRejectingSession(null);
		setRejectReason('');
		setIsRejecting(false);
		// Background server re-fetch to confirm consistency
		await refreshOrg();
	};

	const handleApprove = async (sessionId: string) => {
		if (!user?.id) return;
		const confirmed = window.confirm(
			'Approve this short session and include it in approved totals?',
		);
		if (!confirmed) return;
		setApprovingSession(sessionId);
		const result = await approveSession(sessionId, user.id);
		if (!result || 'error' in result) {
			const message =
				result && 'error' in result
					? result.error
					: 'Failed to approve session.';
			alert(message);
			setApprovingSession(null);
			return;
		}

		setOrg((prev: any) => {
			if (!prev) return prev;
			return {
				...prev,
				projects: prev.projects.map((p: any) => ({
					...p,
					workSessions: p.workSessions.map((s: any) =>
						s.id === sessionId ? { ...s, status: 'COMPLETED' } : s,
					),
				})),
			};
		});
		setRecentlyApprovedSessionId(sessionId);
		setApprovingSession(null);
		setTimeout(
			() =>
				setRecentlyApprovedSessionId((current) =>
					current === sessionId ? null : current,
				),
			1200,
		);
		await refreshOrg();
	};

	const closeActionMenu = () => setActionMenu(null);

	const openSessionDetails = (session: any) => {
		const isPendingReview = session.status === 'PENDING_REVIEW';
		setViewingDetails({
			id: session.id,
			content: isPendingReview
				? session.shortSessionNote?.trim() ||
				  '<p>No justification was provided.</p>'
				: session.reportContent?.trim() ||
				  '<p>No report content was provided.</p>',
			sourceLabel: isPendingReview
				? 'Short Session Justification'
				: 'Work Report',
		});
	};

	const openActionMenu = (
		sessionId: string,
		event: React.MouseEvent<HTMLButtonElement>,
	) => {
		const rect = event.currentTarget.getBoundingClientRect();
		const nextLeft = Math.min(
			window.innerWidth - ACTION_MENU_WIDTH - 8,
			Math.max(8, rect.right - ACTION_MENU_WIDTH),
		);
		const fitsBelow =
			rect.bottom + 8 + ACTION_MENU_HEIGHT < window.innerHeight - 8;
		const nextTop = fitsBelow
			? rect.bottom + 8
			: Math.max(8, rect.top - ACTION_MENU_HEIGHT - 8);

		setActionMenu((current) =>
			current?.sessionId === sessionId
				? null
				: { sessionId, top: nextTop, left: nextLeft },
		);
	};

	useEffect(() => {
		if (!actionMenu) return;

		const handlePointerDown = (event: MouseEvent) => {
			const target = event.target as Node;
			const menuEl = actionMenuRef.current;
			const triggerEl = actionTriggerRefs.current[actionMenu.sessionId];
			if (menuEl?.contains(target) || triggerEl?.contains(target)) return;
			closeActionMenu();
		};

		const handleEscape = (event: KeyboardEvent) => {
			if (event.key === 'Escape') closeActionMenu();
		};

		window.addEventListener('mousedown', handlePointerDown);
		window.addEventListener('resize', closeActionMenu);
		window.addEventListener('scroll', closeActionMenu, true);
		window.addEventListener('keydown', handleEscape);
		return () => {
			window.removeEventListener('mousedown', handlePointerDown);
			window.removeEventListener('resize', closeActionMenu);
			window.removeEventListener('scroll', closeActionMenu, true);
			window.removeEventListener('keydown', handleEscape);
		};
	}, [actionMenu]);

	const activeMenuSession = actionMenu
		? org.projects
				.flatMap((p: any) => p.workSessions || [])
				.find((s: any) => s.id === actionMenu.sessionId)
		: null;

	if (loading)
		return (
			<div className="flex h-screen items-center justify-center">
				Loading dashboard...
			</div>
		);
	if (!user || !org) {
		return (
			<div className="flex h-screen items-center justify-center p-8 text-center text-muted-foreground">
				Access Denied. You must be signed in as an Organisation to view this
				dashboard.
			</div>
		);
	}

	const inviteProjectCurrency = inviteProject
		? org.projects.find((p: any) => p.id === inviteProject)?.currency || 'USD'
		: 'USD';

	return (
		<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in zoom-in duration-300">
			<header className="mb-8 flex items-center justify-between">
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary/70 shadow-lg shadow-primary/20">
						<Building className="h-5 w-5 text-primary-foreground" />
					</div>
					<h1 className="text-2xl font-bold">
						{org.name} <span className="text-primary">Projects</span>
					</h1>
				</div>
				<div className="flex items-center gap-3">
					<ThemeToggle />
					<HeaderProfile />
				</div>
			</header>

			<div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
				<div className="col-span-full flex justify-end">
					<Button
						onClick={() => {
							setCreateProjectError(null);
							setIsCreatingProject(true);
						}}
					>
						<Plus className="mr-2 h-4 w-4" />
						Create New Project
					</Button>
				</div>
				{org.projects.map((project: any) => {
					const projectCurrency = project.currency || 'USD';
					// Exclude REJECTED and PENDING_REVIEW sessions from financial totals.
					// Only fully COMPLETED sessions count toward approved spend.
					const approvedSessions =
						project.workSessions?.filter(
							(s: any) => s.status === 'COMPLETED',
						) || [];
					const totalSpent =
						approvedSessions.reduce(
							(acc: number, s: any) =>
								acc + (s.localAmount ?? s.baseAmount ?? 0),
							0,
						) || 0;
					const budgetLimit = project.budgetLimit || 0;
					const spentPercentage =
						budgetLimit > 0
							? Math.min((totalSpent / budgetLimit) * 100, 100)
							: 0;

					return (
						<Card key={project.id} className="flex flex-col">
							<CardHeader className="pb-4">
								<div className="flex items-start justify-between">
									<div>
										<CardTitle className="text-lg">{project.name}</CardTitle>
										<CardDescription className="mt-1 line-clamp-2">
											{project.description || 'No description provided.'}
										</CardDescription>
									</div>
									<div className="flex flex-col items-end gap-2">
										<div className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground border">
											{formatCurrency(budgetLimit, projectCurrency)} Budget
										</div>
										<Link href={`/organisation/projects/${project.id}`}>
											<Button
												variant="ghost"
												size="sm"
												className="h-7 text-[10px] text-primary hover:text-primary gap-1 px-2"
											>
												View Details <ArrowRight className="h-3 w-3" />
											</Button>
										</Link>
									</div>
								</div>

								{/* Financial Progress Bar */}
								<div className="mt-5 space-y-1.5">
									<div className="flex items-center justify-between text-xs font-medium">
										<span className="text-muted-foreground">
											Total Approved Spent
										</span>
										<span
											className={
												totalSpent >= budgetLimit
													? 'text-destructive font-bold'
													: 'text-foreground'
											}
										>
											{formatCurrency(totalSpent, projectCurrency)}
										</span>
									</div>
									<div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
										<div
											className={`h-full transition-all duration-500 ${
												totalSpent >= budgetLimit
													? 'bg-destructive'
													: 'bg-primary'
											}`}
											style={{ width: `${spentPercentage}%` }}
										/>
									</div>
									<p className="text-[10px] text-right text-muted-foreground">
										{spentPercentage.toFixed(1)}% consumed
									</p>
								</div>
							</CardHeader>

							<CardContent className="flex-1 flex flex-col gap-6">
								{/* Team Members */}
								<div>
									<div className="mb-3 flex items-center justify-between">
										<div className="flex items-center gap-2 text-sm font-semibold">
											<Users className="h-4 w-4 text-primary" />
											Team
										</div>
										<span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground font-medium">
											{project.members.length}
										</span>
									</div>
									{project.members.length > 0 ? (
										<ul className="space-y-2">
											{project.members.map((member: any) => {
												const memberPaid =
													approvedSessions
														.filter((s: any) => s.userId === member.userId)
														.reduce(
															(acc: number, s: any) =>
																acc + (s.localAmount ?? s.baseAmount ?? 0),
															0,
														) || 0;
												return (
													<li
														key={member.id}
														className="flex items-center justify-between text-sm bg-accent/50 px-3 py-2 rounded-md"
													>
														<div className="flex items-center gap-2">
															<div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-bold">
																{member.user.fullName?.charAt(0) ||
																	member.user.email.charAt(0)}
															</div>
															<div className="flex flex-col">
																<span
																	className="truncate max-w-[120px] font-medium leading-none"
																	title={member.user.email}
																>
																	{member.user.fullName || member.user.email}
																</span>
																<span className="text-[10px] text-muted-foreground mt-0.5 font-mono">
																	{formatCurrency(memberPaid, projectCurrency)}{' '}
																	paid
																</span>
															</div>
														</div>
														<span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-500">
															{formatCurrency(
																member.hourlyRate || 0,
																projectCurrency,
															)}
															/hr
														</span>
													</li>
												);
											})}
										</ul>
									) : (
										<div className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
											No team members yet.
										</div>
									)}

									<AnimatePresence>
										{inviteProject === project.id ? (
											<motion.form
												initial={{ height: 0, opacity: 0 }}
												animate={{ height: 'auto', opacity: 1 }}
												exit={{ height: 0, opacity: 0 }}
												onSubmit={(e) => handleInvite(project.id, e)}
												className="overflow-hidden mt-3 space-y-3 rounded-lg border bg-card p-3 shadow-sm border-primary/20"
											>
												{inviteError && (
													<div className="text-xs text-destructive">
														{inviteError}
													</div>
												)}
												{generatedLink && (
													<div className="text-xs p-2 bg-primary/10 text-primary border border-primary/20 rounded break-all select-all mb-2 cursor-copy">
														{generatedLink}
													</div>
												)}
												<div className="space-y-1.5 mb-2">
													<label className="text-xs font-medium text-muted-foreground">
														Freelancer Email
													</label>
													<div className="relative">
														<Mail className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
														<Input
															type="email"
															required
															placeholder="freelancer@example.com"
															className="h-8 pl-8 text-xs"
															value={inviteEmail}
															onChange={(e) => setInviteEmail(e.target.value)}
														/>
													</div>
												</div>
												<div className="space-y-1.5">
													<label className="text-xs font-medium text-muted-foreground">
														Hourly Rate ({inviteProjectCurrency})
													</label>
													<div className="relative">
														<DollarSign className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
														<Input
															type="number"
															required
															min="1"
															placeholder="50"
															className="h-8 pl-8 text-xs font-mono"
															value={hourlyRate}
															onChange={(e) =>
																setHourlyRate(Number(e.target.value) || '')
															}
														/>
													</div>
												</div>
												<div className="flex gap-2 pt-1">
													<Button
														type="button"
														variant="ghost"
														size="sm"
														className="h-7 text-xs w-full"
														onClick={() => {
															setInviteProject(null);
															setInviteError(null);
															setGeneratedLink(null);
														}}
													>
														Close
													</Button>
													<Button
														type="submit"
														size="sm"
														className="h-7 text-xs w-full"
													>
														Generate Link
													</Button>
												</div>
											</motion.form>
										) : (
											<Button
												variant="outline"
												className="w-full text-xs h-8 text-muted-foreground mt-3 border-dashed"
												onClick={() => {
													setInviteProject(project.id);
													setHourlyRate('');
													setGeneratedLink(null);
													setInviteError(null);
												}}
											>
												<Plus className="mr-1 h-3 w-3" />
												Invite Freelancer
											</Button>
										)}
									</AnimatePresence>
								</div>

								{/* Time Logs Table */}
								<div className="flex-1 flex flex-col">
									<div className="mb-3 flex items-center justify-between">
										<div className="flex items-center gap-2 text-sm font-semibold">
											<FileText className="h-4 w-4 text-primary" />
											Submitted Work Logs
										</div>
									</div>

									<div className="flex-1 rounded-md border min-h-[180px] overflow-hidden flex flex-col">
										{project.workSessions && project.workSessions.length > 0 ? (
											<div className="overflow-x-auto">
												<table className="w-full text-xs text-left">
													<thead className="bg-secondary/50 text-muted-foreground border-b text-[10px] uppercase font-semibold">
														<tr>
															<th className="px-3 py-2">Freelancer</th>
															<th className="px-3 py-2">Time</th>
															<th className="px-3 py-2 text-right">Cost</th>
															<th className="px-3 py-2">Status</th>
															<th className="px-2 py-2 w-14 text-center">
																Report
															</th>
															<th className="px-3 py-2 text-center">Reason</th>
															<th className="sticky right-0 z-20 w-14 px-2 py-2 text-right bg-secondary/95 backdrop-blur supports-backdrop-filter:bg-secondary/80 border-l border-border shadow-sm">
																Actions
															</th>
														</tr>
													</thead>
													<tbody className="divide-y text-[11px]">
														{project.workSessions.map((session: any) => {
															const isRejected = session.status === 'REJECTED';
															const isPendingReview =
																session.status === 'PENDING_REVIEW';
															const stickyActionCellBg = isRejected
																? 'bg-background'
																: isPendingReview
																? 'bg-amber-50 dark:bg-amber-950/30'
																: 'bg-card';
															return (
																<tr
																	key={session.id}
																	className={`transition-colors border-l-2 ${
																		isRejected
																			? 'border-red-300 dark:border-red-800 bg-background hover:bg-muted/40'
																			: isPendingReview
																			? 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/70 dark:hover:bg-amber-950/35'
																			: 'border-transparent hover:bg-muted/50'
																	} ${
																		recentlyApprovedSessionId === session.id
																			? 'animate-in fade-in zoom-in-95 duration-500 bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-400'
																			: ''
																	}`}
																>
																	<td className="px-3 py-2 font-medium truncate max-w-[90px] text-foreground">
																		{session.user?.fullName || 'User'}
																	</td>
																	<td className="px-3 py-2 text-muted-foreground font-mono">
																		{formatDuration(
																			session.durationSeconds || 0,
																		)}
																	</td>
																	<td
																		className={`px-3 py-2 text-right font-semibold font-mono tabular-nums ${
																			isRejected
																				? 'line-through text-red-400/70 dark:text-red-500/60'
																				: isPendingReview
																				? 'text-amber-600 dark:text-amber-400'
																				: 'text-emerald-600 dark:text-emerald-500'
																		}`}
																	>
																		+
																		{formatCurrency(
																			session.localAmount ??
																				session.baseAmount ??
																				0,
																			projectCurrency,
																		)}
																	</td>
																	<td className="px-3 py-2">
																		{isRejected ? (
																			<Badge className="text-[10px] bg-destructive/12 text-destructive border border-destructive/25 dark:bg-destructive/20 dark:text-red-300 dark:border-destructive/35 font-semibold">
																				REJECTED
																			</Badge>
																		) : isPendingReview ? (
																			<Badge
																				className="text-[10px] bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/70 cursor-pointer font-semibold"
																				onClick={() =>
																					setViewingJustification({
																						id: session.id,
																						note:
																							session.shortSessionNote?.trim() ||
																							'No justification was provided.',
																					})
																				}
																				title="Click to view freelancer justification"
																			>
																				Short Session · Pending
																			</Badge>
																		) : (
																			<Badge
																				className={`text-[10px] bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/70 font-semibold ${
																					recentlyApprovedSessionId ===
																					session.id
																						? 'animate-pulse'
																						: ''
																				}`}
																			>
																				APPROVED
																			</Badge>
																		)}
																	</td>
																	<td className="px-2 py-2 text-center">
																		<Button
																			variant="ghost"
																			size="icon"
																			className="h-7 w-7 text-slate-400 hover:text-primary hover:bg-primary/10"
																			onClick={() =>
																				openSessionDetails(session)
																			}
																			title="View Work Report"
																		>
																			<Eye className="h-4 w-4" />
																		</Button>
																	</td>
																	<td className="px-3 py-2 text-center">
																		{isRejected ? (
																			<Button
																				variant="ghost"
																				size="icon"
																				className="h-6 w-6 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
																				onClick={() =>
																					setViewingReason({
																						id: session.id,
																						reason:
																							session.rejectionReason?.trim() ||
																							'No rejection reason was provided.',
																					})
																				}
																				title="View rejection reason"
																			>
																				<Eye className="h-3.5 w-3.5" />
																			</Button>
																		) : isPendingReview ? (
																			<Button
																				variant="ghost"
																				size="icon"
																				className="h-6 w-6 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
																				onClick={() =>
																					setViewingJustification({
																						id: session.id,
																						note:
																							session.shortSessionNote?.trim() ||
																							'No justification was provided.',
																					})
																				}
																				title="View short session justification"
																			>
																				<MessageSquare className="h-3.5 w-3.5" />
																			</Button>
																		) : (
																			<span className="text-[10px] text-muted-foreground">
																				-
																			</span>
																		)}
																	</td>
																	<td
																		className={`sticky right-0 z-10 w-14 px-2 py-2 text-right border-l border-border ${stickyActionCellBg} shadow-sm`}
																	>
																		<Button
																			variant="ghost"
																			size="icon"
																			className="h-7 w-7 text-muted-foreground/70 hover:text-foreground hover:bg-accent"
																			onClick={(event) =>
																				openActionMenu(session.id, event)
																			}
																			ref={(el) => {
																				actionTriggerRefs.current[session.id] =
																					el;
																			}}
																			title="Session actions"
																			aria-haspopup="menu"
																			aria-expanded={
																				actionMenu?.sessionId === session.id
																			}
																		>
																			<MoreHorizontal className="h-4 w-4" />
																		</Button>
																	</td>
																</tr>
															);
														})}
													</tbody>
												</table>
											</div>
										) : (
											<div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
												<Clock className="h-8 w-8 text-muted-foreground/30 mb-2" />
												<p className="text-xs text-muted-foreground">
													No time has been logged against this project yet.
												</p>
											</div>
										)}
									</div>
								</div>
							</CardContent>
						</Card>
					);
				})}

				{org.projects.length === 0 && (
					<div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center bg-card">
						<div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent">
							<Building className="h-6 w-6 text-accent-foreground" />
						</div>
						<h3 className="text-lg font-medium">No projects found</h3>
						<p className="mt-1 max-w-sm text-sm text-muted-foreground">
							Get started by creating your first project to invite freelancers
							and manage budgets.
						</p>
						<Button
							className="mt-6 shadow-sm"
							onClick={() => {
								setCreateProjectError(null);
								setIsCreatingProject(true);
							}}
						>
							<Plus className="mr-2 h-4 w-4" /> Create Project
						</Button>
					</div>
				)}
			</div>

			{typeof document !== 'undefined' &&
				createPortal(
					<AnimatePresence>
						{actionMenu && activeMenuSession && (
							<motion.div
								ref={actionMenuRef}
								initial="hidden"
								animate="visible"
								exit="exit"
								variants={{
									hidden: { opacity: 0, scale: 0.98, y: -4 },
									visible: {
										opacity: 1,
										scale: 1,
										y: 0,
										transition: dropdownTransition,
									},
									exit: {
										opacity: 0,
										scale: 0.98,
										y: -2,
										transition: dropdownExitTransition,
									},
								}}
								className="fixed z-50 w-48 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-xl transform-gpu will-change-transform"
								style={{
									top: actionMenu.top,
									left: actionMenu.left,
									transformOrigin: 'top right',
								}}
								role="menu"
							>
								{activeMenuSession.status === 'PENDING_REVIEW' && (
									<button
										type="button"
										className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
										onClick={() => {
											closeActionMenu();
											void handleApprove(activeMenuSession.id);
										}}
										disabled={approvingSession === activeMenuSession.id}
									>
										<Check className="h-3.5 w-3.5" />
										{approvingSession === activeMenuSession.id
											? 'Approving...'
											: 'Approve'}
									</button>
								)}

								{activeMenuSession.status !== 'REJECTED' ? (
									<button
										type="button"
										className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-red-700 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
										onClick={() => {
											closeActionMenu();
											setRejectingSession(activeMenuSession.id);
										}}
									>
										<X className="h-3.5 w-3.5" />
										Reject
									</button>
								) : (
									<div className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-muted-foreground/60 cursor-not-allowed">
										<X className="h-3.5 w-3.5" />
										Reject (Unavailable)
									</div>
								)}

								<button
									type="button"
									className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent"
									onClick={() => {
										closeActionMenu();
										openSessionDetails(activeMenuSession);
									}}
								>
									<Eye className="h-3.5 w-3.5" />
									View Details
								</button>
							</motion.div>
						)}
					</AnimatePresence>,
					document.body,
				)}

			<Dialog
				open={isCreatingProject}
				onOpenChange={(open) => {
					if (isCreatingProjectPending) return;
					setIsCreatingProject(open);
					if (!open) setCreateProjectError(null);
				}}
			>
				<DialogContent className="max-w-lg">
					<form onSubmit={handleCreateProject}>
						<DialogHeader>
							<DialogTitle>Create New Project</DialogTitle>
							<DialogDescription>
								Set up project details, budget, and base currency for all
								project billing.
							</DialogDescription>
						</DialogHeader>
						<DialogBody className="space-y-4">
							{createProjectError && (
								<div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
									{createProjectError}
								</div>
							)}
							<div className="space-y-2">
								<label className="text-sm font-medium">Project Name *</label>
								<Input
									placeholder="e.g. Website Redesign"
									value={projectName}
									onChange={(e) => setProjectName(e.target.value)}
									required
								/>
							</div>
							<div className="space-y-2">
								<label className="text-sm font-medium">Total Budget *</label>
								<Input
									type="number"
									placeholder="10000"
									value={budgetLimit}
									onChange={(e) => setBudgetLimit(Number(e.target.value) || '')}
									required
									min="1"
								/>
							</div>
							<div className="space-y-2">
								<label className="text-sm font-medium">Currency *</label>
								<select
									className="h-10 w-full rounded-md border bg-background px-3 text-sm"
									value={projectCurrency}
									onChange={(e) =>
										setProjectCurrency(e.target.value as 'USD' | 'EUR' | 'VND')
									}
								>
									<option value="USD">USD</option>
									<option value="EUR">EUR</option>
									<option value="VND">VND</option>
								</select>
							</div>
							<div className="space-y-2">
								<label className="text-sm font-medium">
									Description (Optional)
								</label>
								<textarea
									className="min-h-[90px] w-full rounded-md border bg-background px-3 py-2 text-sm"
									placeholder="Short project context..."
									value={projectDesc}
									onChange={(e) => setProjectDesc(e.target.value)}
								/>
							</div>
						</DialogBody>
						<DialogFooter className="flex justify-end gap-2">
							<Button
								type="button"
								variant="outline"
								onClick={() => setIsCreatingProject(false)}
								disabled={isCreatingProjectPending}
							>
								Cancel
							</Button>
							<Button type="submit" disabled={isCreatingProjectPending}>
								{isCreatingProjectPending ? (
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								) : null}
								{isCreatingProjectPending ? 'Creating...' : 'Create'}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			{/* Reject Session Dialog */}
			<Dialog
				open={!!rejectingSession}
				onOpenChange={(open) => !open && setRejectingSession(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-500">
							<AlertTriangle className="h-5 w-5" />
							Reject Work Session
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<DialogDescription className="mb-4">
							Please provide a clear reason for rejecting this session. The
							freelancer will see this feedback, and the cost will be excluded
							from the approved budget.
						</DialogDescription>
						<div className="space-y-2">
							<label className="text-sm font-medium text-foreground">
								Rejection Reason
							</label>
							<textarea
								className="w-full min-h-[100px] p-3 text-sm rounded-md border bg-background"
								placeholder="e.g. Incomplete objectives, mismatched requirements..."
								value={rejectReason}
								onChange={(e) => setRejectReason(e.target.value)}
							/>
						</div>
					</DialogBody>
					<DialogFooter className="flex justify-end gap-2">
						<Button
							variant="outline"
							onClick={() => setRejectingSession(null)}
							disabled={isRejecting}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={handleReject}
							disabled={isRejecting || !rejectReason.trim()}
						>
							{isRejecting ? 'Rejecting...' : 'Confirm Rejection'}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={!!viewingReason}
				onOpenChange={(open) => !open && setViewingReason(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-500">
							<AlertTriangle className="h-5 w-5" />
							Rejection Feedback
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200 whitespace-pre-wrap">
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

			<Dialog
				open={!!viewingJustification}
				onOpenChange={(open) => !open && setViewingJustification(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-500">
							<MessageSquare className="h-5 w-5" />
							Short Session Justification
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 whitespace-pre-wrap">
							{viewingJustification?.note}
						</div>
					</DialogBody>
					<DialogFooter className="flex justify-end">
						<Button
							variant="outline"
							onClick={() => setViewingJustification(null)}
						>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<AnimatePresence>
				{viewingDetails && (
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={detailsBackdropTransition}
						className="fixed inset-0 z-60 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[6px] will-change-opacity"
						role="dialog"
						aria-modal="true"
						aria-label="View work report details"
						onClick={() => setViewingDetails(null)}
					>
						<motion.div
							initial="hidden"
							animate="visible"
							exit="exit"
							variants={{
								hidden: { opacity: 0, scale: 0.97, y: 10 },
								visible: {
									opacity: 1,
									scale: 1,
									y: 0,
									transition: detailsContentEnterTransition,
								},
								exit: {
									opacity: 0,
									scale: 0.99,
									y: 8,
									transition: detailsContentExitTransition,
								},
							}}
							className="w-full max-w-3xl rounded-xl border bg-card shadow-2xl transform-gpu will-change-transform"
							onClick={(event) => event.stopPropagation()}
						>
							<div className="flex items-center justify-between border-b px-6 py-4">
								<div className="flex items-center gap-2">
									<Eye className="h-5 w-5 text-primary" />
									<div>
										<p className="text-sm font-semibold">View Details</p>
										<p className="text-xs text-muted-foreground">
											{viewingDetails.sourceLabel}
										</p>
									</div>
								</div>
								<Button
									variant="ghost"
									size="icon"
									className="h-8 w-8"
									onClick={() => setViewingDetails(null)}
								>
									<X className="h-4 w-4" />
								</Button>
							</div>
							<div className="p-6">
								<Editor
									value={viewingDetails.content}
									onChange={() => {}}
									disabled
									showToolbar={false}
								/>
							</div>
						</motion.div>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}
