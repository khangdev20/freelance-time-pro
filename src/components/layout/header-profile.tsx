'use client';

import { Badge } from '@/components/ui/badge';
import { useTimer } from '@/hooks/use-timer';
import { syncUserToDatabase } from '@/lib/auth-sync';
import { supabase } from '@/lib/supabase';
import { AnimatePresence, motion } from 'framer-motion';
import {
	AlertCircle,
	Building,
	ChevronDown,
	Clock,
	LayoutDashboard,
	LogOut,
	Settings,
	User,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export function HeaderProfile() {
	const router = useRouter();
	// `dbUser` is fetched from the `users` table (single source of truth for UI)
	const [dbUser, setDbUser] = useState<any>(null);
	// `authEmail` is derived from the session object only (we still need the email for display)
	const [authEmail, setAuthEmail] = useState<string | null>(null);
	const [open, setOpen] = useState(false);
	const menuRef = useRef<HTMLDivElement>(null);

	const { isRunning, currentSession, isPendingReport } = useTimer(
		dbUser?.id || null,
	);
	const [activeProjectName, setActiveProjectName] =
		useState<string>('Active Project');

	const [loading, setLoading] = useState(true);
	
	// Track the last synced external ID to prevent redundant loading state flashes on Window Focus
	const lastAuthSyncId = useRef<string | null>(null);

	useEffect(() => {
		let mounted = true;

		/**
		 * Fetch the user's profile record from the `users` database table.
		 * This is the single source of truth for the UI: names, avatars, roles
		 * are all read from the DB, not from the Supabase Auth session object.
		 *
		 * If the DB record is missing (e.g. user signed up before sync was introduced),
		 * we trigger a best-effort sync and retry once before giving up gracefully.
		 */
		const fetchDbProfile = async (sessionUser: any, accessToken: string) => {
			setAuthEmail(sessionUser.email ?? null);

			let hasDbRecord = false;

			// 1. Initial optimistic fetch from DB
			const { data, error } = await supabase
				.from('users')
				.select('*')
				.eq('external_id', sessionUser.id)
				.single();

			if (!mounted) return;

			// Provide fast UI rendering based on existing data
			if (!error && data) {
				setDbUser(data);
				setLoading(false);
				hasDbRecord = true;
			} else {
				console.warn(
					'[HeaderProfile]: DB profile not found. Waiting for sync...',
				);
			}

			// 2. "Always Sync" Strategy: Application-level proactive upside
			// We perform this sync in the background every time to mirror remote auth changes.
			try {
				const metadataFullName =
					sessionUser.user_metadata?.full_name ||
					sessionUser.user_metadata?.name ||
					null;

				const syncResult = await syncUserToDatabase({
					accessToken,
					fullName: metadataFullName,
					// Preserve role preference if available
					role: sessionUser.user_metadata?.role,
					companyName: sessionUser.user_metadata?.company_name,
				});

				// 3. Refetch fresh synced data (silently swaps in the latest state)
				if (syncResult.ok && mounted) {
					const { data: retryData } = await supabase
						.from('users')
						.select('*')
						.eq('external_id', sessionUser.id)
						.single();

					if (mounted && retryData) {
						setDbUser(retryData);
						setLoading(false);
						hasDbRecord = true;
					}
				}
			} catch (syncErr) {
				console.error('[HeaderProfile]: Background sync failed:', syncErr);
			}

			// If everything failed (no existing record and sync threw error), set a minimal placeholder.
			// Crucially: we do NOT use the email as a name fallback here.
			if (mounted && !hasDbRecord) {
				setDbUser({
					full_name: null,
					role: sessionUser.user_metadata?.role || 'Freelancer',
					avatar_url: null,
					company_name: null,
				});
				setLoading(false);
			}
		};

		const initialize = async () => {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (session?.user) {
				lastAuthSyncId.current = session.user.id;
				await fetchDbProfile(session.user, session.access_token);
			} else if (mounted) {
				setLoading(false);
			}
		};

		initialize();

		const { data: authListener } = supabase.auth.onAuthStateChange(
			async (event, session) => {
				if (!mounted) return;

				if (session?.user) {
					// Only show loading if this is a structurally new user session (prevents window-focus flicker)
					if (lastAuthSyncId.current !== session.user.id) {
						setLoading(true);
					}
					lastAuthSyncId.current = session.user.id;
					
					// This will run silently in the background if loading is false
					await fetchDbProfile(session.user, session.access_token);
				} else {
					// Session cleared (e.g., after logout)
					setDbUser(null);
					setAuthEmail(null);
					lastAuthSyncId.current = null;
					setLoading(false);
				}
			},
		);

		return () => {
			mounted = false;
			authListener.subscription.unsubscribe();
		};
	}, []);

	// Fetch running project name when timer is active
	useEffect(() => {
		if (isRunning && currentSession?.projectId && dbUser?.id) {
			fetch('/api/freelancer/projects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId: dbUser.id }),
			})
				.then((res) => res.json())
				.then((data) => {
					const found = data.projects?.find(
						(p: any) => p.id === currentSession.projectId,
					);
					if (found) setActiveProjectName(found.name);
				})
				.catch(console.error);
		}
	}, [isRunning, currentSession?.projectId, dbUser?.id]);

	useEffect(() => {
		function handleClickOutside(event: MouseEvent) {
			if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
				setOpen(false);
			}
		}
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, []);

	/**
	 * Reliable logout:
	 * 1. Clear all local component state immediately (prevents stale UI flashes)
	 * 2. Call Supabase signOut to terminate the remote session
	 * 3. Use window.location.href (hard redirect) to fully reset JS state/memory
	 */
	const handleLogout = async () => {
		setOpen(false);
		// Clear local state first
		setDbUser(null);
		setAuthEmail(null);

		try {
			await supabase.auth.signOut();
		} catch (err) {
			console.error('[Logout Error]:', err);
			// Proceed with redirect even if signOut fails – the client session
			// will be cleared by the hard navigation anyway.
		} finally {
			// Hard redirect ensures all cached state/memory is cleared
			window.location.href = '/login';
		}
	};

	if (loading || (authEmail && !dbUser)) {
		return (
			<div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 animate-pulse">
				<div className="h-8 w-8 rounded-full bg-secondary" />
				<div className="space-y-1">
					<div className="h-3 w-16 rounded bg-secondary" />
					<div className="h-2 w-12 rounded bg-secondary" />
				</div>
			</div>
		);
	}

	if (!dbUser && !loading) {
		return (
			<div className="flex items-center gap-2">
				<button
					onClick={() => router.push('/login')}
					className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2"
				>
					Login
				</button>
				<button
					onClick={() => router.push('/signup')}
					className="text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors px-4 py-1.5 rounded-lg shadow-sm"
				>
					Sign Up
				</button>
			</div>
		);
	}

	// ── All display data is sourced exclusively from the `users` DB table ──
	const isFreelancer = dbUser?.role?.toLowerCase() === 'freelancer';
	const isOrg = dbUser?.role?.toLowerCase() === 'organisation';

	// Display name logic: org shows company name first, then personal name
	const displayName = isOrg
		? dbUser?.company_name || dbUser?.full_name || 'Organisation'
		: dbUser?.full_name || 'User';

	return (
		<div className="flex items-center gap-3">
			{/* Organisation Priority Call-To-Action */}
			{isOrg && (
				<button
					onClick={() => router.push('/organisation')}
					className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/20 bg-primary/5 text-primary text-sm font-medium hover:bg-primary/10 transition-colors"
				>
					<Building className="h-4 w-4" />
					Manage Projects
				</button>
			)}

			<div className="relative" ref={menuRef}>
				<button
					onClick={() => setOpen(!open)}
					className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring text-left"
				>
					<div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary overflow-hidden border">
						{dbUser?.avatar_url ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img
								src={dbUser.avatar_url}
								alt="Avatar"
								className="h-full w-full object-cover"
							/>
						) : (
							<User className="h-4 w-4 text-muted-foreground" />
						)}

						{/* Active Ping Indicator overlaid on avatar if timer is running */}
						{(isRunning || isPendingReport) && isFreelancer && (
							<span
								className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-card shadow-sm ${
									isRunning
										? 'bg-emerald-500 shadow-emerald-500/50'
										: 'bg-destructive shadow-destructive/50'
								}`}
							/>
						)}
					</div>

					<div className="hidden sm:block">
						<p className="text-sm font-medium leading-none">{displayName}</p>
						<p className="text-xs text-muted-foreground mt-0.5">
							{dbUser?.role}
						</p>
					</div>

					{/* Active Timer / Pending Badge beside profile info */}
					{isFreelancer && (
						<>
							{isRunning && (
								<Badge
									variant="success"
									className="ml-1 hidden md:flex animate-pulse shadow-sm px-1.5 py-0 text-[10px] h-5 border-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
								>
									<Clock className="mr-1 h-3 w-3" />
									{activeProjectName}
								</Badge>
							)}
							{isPendingReport && !isRunning && (
								<Badge
									variant="destructive"
									className="ml-1 hidden md:flex animate-pulse shadow-sm px-1.5 py-0 text-[10px] h-5 border-0 bg-destructive/15 text-destructive"
								>
									<AlertCircle className="mr-1 h-3 w-3" />
									Report
								</Badge>
							)}
						</>
					)}

					<ChevronDown
						className={`ml-1 h-4 w-4 text-muted-foreground transition-transform duration-200 ${
							open ? 'rotate-180' : ''
						}`}
					/>
				</button>

				<AnimatePresence>
					{open && (
						<motion.div
							initial={{ opacity: 0, scale: 0.95, y: 10 }}
							animate={{ opacity: 1, scale: 1, y: 0 }}
							exit={{ opacity: 0, scale: 0.95, y: 10 }}
							transition={{ duration: 0.15 }}
							className="absolute right-0 top-full mt-2 w-56 origin-top-right rounded-xl border border-border bg-popover shadow-lg z-50 overflow-hidden"
						>
							<div className="px-3 py-2 border-b border-border/50 bg-muted/30">
								<p className="text-sm font-medium leading-none">
									{dbUser?.full_name || displayName}
								</p>
								<div className="flex items-center gap-1.5 mt-2">
									<Badge
										variant="secondary"
										className="px-1.5 py-0 text-[10px] h-4 rounded-sm bg-accent"
									>
										{dbUser?.role}
									</Badge>
									{authEmail && (
										<p className="text-[10px] text-muted-foreground truncate">
											{authEmail}
										</p>
									)}
								</div>
							</div>

							<div className="p-1.5 flex flex-col gap-0.5">
								<button
									onClick={() => {
										router.push('/profile');
										setOpen(false);
									}}
									className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground text-left"
								>
									<Settings className="h-4 w-4 text-muted-foreground" />
									Profile Settings
								</button>

								{isFreelancer ? (
									<button
										onClick={() => {
											router.push('/');
											setOpen(false);
										}}
										className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground text-left"
									>
										<LayoutDashboard className="h-4 w-4 text-muted-foreground" />
										Freelancer Dashboard
									</button>
								) : (
									<button
										onClick={() => {
											router.push('/organisation');
											setOpen(false);
										}}
										className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground text-left"
									>
										<Building className="h-4 w-4 text-muted-foreground" />
										Organisation Projects
									</button>
								)}
							</div>

							<div className="border-t border-border/50 p-1.5">
								<button
									onClick={handleLogout}
									className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 transition-colors text-left font-medium"
								>
									<LogOut className="h-4 w-4" />
									Logout Account
								</button>
							</div>
						</motion.div>
					)}
				</AnimatePresence>
			</div>
		</div>
	);
}
