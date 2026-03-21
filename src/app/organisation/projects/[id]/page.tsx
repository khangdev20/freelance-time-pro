'use client';

import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import { HeaderProfile } from '@/components/layout/header-profile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase';
import { formatCurrency, formatDuration } from '@/lib/utils';
import {
	AlertTriangle,
	ArrowLeft,
	BarChart3,
	Building,
	Check,
	CheckCircle2,
	Clock,
	Eye,
	FileText,
	Loader2,
	Medal,
	MessageSquare,
	MoreHorizontal,
	TrendingUp,
	Users,
	XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	Pie,
	PieChart,
	Tooltip as RechartsTip,
	ResponsiveContainer,
	XAxis,
	YAxis,
} from 'recharts';
import { approveSession, rejectSession } from '../../actions';
import { getOrgProjectDetails } from './actions';

// ── Colour palette for pie / leaderboard avatars ────────────────────────────
const PIE_COLORS = [
	'hsl(var(--chart-1))',
	'hsl(var(--chart-2))',
	'hsl(var(--chart-3))',
	'hsl(var(--chart-4))',
	'hsl(var(--chart-5))',
	'hsl(var(--primary))',
];

// ── Circular budget gauge ────────────────────────────────────────────────────
function BudgetGauge({
	pct,
	spent,
	budget,
	currency,
}: {
	pct: number;
	spent: number;
	budget: number;
	currency: string;
}) {
	const r = 50;
	const circ = 2 * Math.PI * r;
	const offset = circ * (1 - Math.min(pct, 100) / 100);
	const over = pct >= 100;

	return (
		<div className="flex flex-col items-center gap-3">
			<div className="relative">
				<svg
					width="136"
					height="136"
					viewBox="0 0 136 136"
					className="-rotate-90"
				>
					<defs>
						<linearGradient id="gGrad" x1="0%" y1="0%" x2="100%" y2="0%">
							<stop offset="0%" stopColor="hsl(var(--primary))" />
							<stop offset="100%" stopColor="hsl(var(--chart-3))" />
						</linearGradient>
					</defs>
					<circle
						cx="68"
						cy="68"
						r={r}
						fill="none"
						strokeWidth="11"
						stroke="currentColor"
						className="text-muted/20"
					/>
					<circle
						cx="68"
						cy="68"
						r={r}
						fill="none"
						strokeWidth="11"
						strokeLinecap="round"
						stroke={over ? 'hsl(var(--destructive))' : 'url(#gGrad)'}
						strokeDasharray={circ}
						strokeDashoffset={offset}
						style={{ transition: 'stroke-dashoffset 1s ease' }}
					/>
				</svg>
				<div className="absolute inset-0 flex flex-col items-center justify-center rotate-90">
					<span
						className={`text-2xl font-black tabular-nums leading-none ${
							over ? 'text-red-500' : 'text-foreground'
						}`}
					>
						{Math.round(Math.min(pct, 999))}%
					</span>
					<span className="text-[10px] text-muted-foreground mt-0.5">
						of budget
					</span>
				</div>
			</div>
			<div className="text-center">
				<p className="text-sm font-bold">{formatCurrency(spent, currency)}</p>
				<p className="text-[10px] text-muted-foreground">
					of {formatCurrency(budget, currency)}
				</p>
			</div>
		</div>
	);
}

// ── Recharts custom tooltips ──────────────────────────────────────────────────
function BurnTip({ active, payload, label }: any) {
	if (!active || !payload?.length) return null;
	return (
		<div className="rounded-lg border bg-card px-3 py-2 shadow-lg text-xs">
			<p className="font-semibold mb-0.5">{label}</p>
			<p className="text-primary font-mono">{payload[0].value} hrs</p>
		</div>
	);
}

function PieTip({ active, payload }: any) {
	if (!active || !payload?.length) return null;
	const d = payload[0].payload;
	return (
		<div className="rounded-lg border bg-card px-3 py-2 shadow-lg text-xs">
			<p className="font-semibold">{d.fullName}</p>
			<p className="text-muted-foreground">
				{d.hours} hrs · {formatCurrency(d.value, 'USD')}
			</p>
		</div>
	);
}

// ─────────────────────────────────────────────────────────────────────────────
export default function OrgProjectDetailPage() {
	const params = useParams();
	const router = useRouter();
	const projId = params.id as string;

	const [user, setUser] = useState<any>(null);
	const [data, setData] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [sessions, setSessions] = useState<any[]>([]);

	// Review section state
	const [filter, setFilter] = useState<
		'ALL' | 'ACTIVE' | 'REJECTED' | 'REVIEW'
	>('ALL');
	const [focusFl, setFocusFl] = useState<string | null>(null);

	// Reject modal
	const [rejectId, setRejectId] = useState<string | null>(null);
	const [reason, setReason] = useState('');
	const [rejecting, setRejecting] = useState(false);
	const [viewReason, setViewReason] = useState<{
		id: string;
		reason: string;
	} | null>(null);
	const [viewJustification, setViewJustification] = useState<{
		id: string;
		note: string;
	} | null>(null);
	const [actionMenuId, setActionMenuId] = useState<string | null>(null);
	const [approvingId, setApprovingId] = useState<string | null>(null);
	const [recentlyApprovedId, setRecentlyApprovedId] = useState<string | null>(
		null,
	);

	const loadData = useCallback(
		async (uid: string) => {
			const res = await getOrgProjectDetails(projId, uid);
			if (!res) {
				router.push('/organisation');
				return;
			}
			setData(res);
			setSessions(res.sessions);
			setLoading(false);
		},
		[projId, router],
	);

	useEffect(() => {
		supabase.auth.getSession().then(async ({ data: { session } }) => {
			if (!session?.user) {
				router.push('/login');
				return;
			}
			setUser(session.user);
			await loadData(session.user.id);
		});
	}, [loadData, router]);

	const handleReject = async () => {
		if (!rejectId || !reason.trim() || !user?.id) return;
		setRejecting(true);
		const res = await rejectSession(rejectId, reason, user.id);
		if (res && 'error' in res) {
			alert(res.error);
			setRejecting(false);
			return;
		}
		// Optimistic update
		const rid = rejectId;
		const rsn = reason;
		setSessions((prev) =>
			prev.map((s) =>
				s.id === rid ? { ...s, status: 'REJECTED', rejectionReason: rsn } : s,
			),
		);
		setRejectId(null);
		setReason('');
		setRejecting(false);
		await loadData(user.id);
	};

	const handleApprove = async (sessionId: string) => {
		if (!user?.id) return;
		const confirmed = window.confirm(
			'Approve this short session and include it in approved totals?',
		);
		if (!confirmed) return;
		setApprovingId(sessionId);
		const res = await approveSession(sessionId, user.id);
		if (res && 'error' in res) {
			alert(res.error);
			setApprovingId(null);
			return;
		}
		setSessions((prev) =>
			prev.map((s) => (s.id === sessionId ? { ...s, status: 'COMPLETED' } : s)),
		);
		setRecentlyApprovedId(sessionId);
		setApprovingId(null);
		setTimeout(
			() =>
				setRecentlyApprovedId((current) =>
					current === sessionId ? null : current,
				),
			1200,
		);
		await loadData(user.id);
	};

	useEffect(() => {
		if (!actionMenuId) return;
		const handlePointerDown = (event: MouseEvent) => {
			const target = event.target as HTMLElement | null;
			if (target?.closest('[data-action-menu-root="true"]')) return;
			setActionMenuId(null);
		};
		const handleEscape = (event: KeyboardEvent) => {
			if (event.key === 'Escape') setActionMenuId(null);
		};
		const handleScroll = () => setActionMenuId(null);
		window.addEventListener('mousedown', handlePointerDown);
		window.addEventListener('keydown', handleEscape);
		window.addEventListener('scroll', handleScroll, true);
		return () => {
			window.removeEventListener('mousedown', handlePointerDown);
			window.removeEventListener('keydown', handleEscape);
			window.removeEventListener('scroll', handleScroll, true);
		};
	}, [actionMenuId]);

	if (loading)
		return (
			<div className="flex h-screen items-center justify-center gap-3 text-muted-foreground">
				<Loader2 className="h-5 w-5 animate-spin text-primary" /> Loading
				project…
			</div>
		);
	if (!data) return null;

	const {
		project,
		financials,
		freelancerStats,
		dailyActivity,
		workDistribution,
	} = data;

	const displaySessions = sessions
		.filter((s) => {
			if (filter === 'ACTIVE') return s.status === 'COMPLETED';
			if (filter === 'REJECTED') return s.status === 'REJECTED';
			if (filter === 'REVIEW') return s.status === 'PENDING_REVIEW';
			return ['COMPLETED', 'REJECTED', 'PENDING_REVIEW'].includes(s.status);
		})
		.filter((s) => (focusFl ? s.user.email === focusFl : true));

	return (
		<div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in zoom-in duration-300 space-y-6">
			{/* ── Header ── */}
			<header className="flex items-start justify-between gap-4">
				<div className="flex items-center gap-3">
					<Link href="/organisation">
						<Button
							variant="ghost"
							size="icon"
							className="h-9 w-9 rounded-full"
						>
							<ArrowLeft className="h-4 w-4" />
						</Button>
					</Link>
					<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary/70 shadow-lg shadow-primary/20">
						<Building className="h-5 w-5 text-primary-foreground" />
					</div>
					<div>
						<h1 className="text-2xl font-black tracking-tight">
							{project.name}
						</h1>
						{project.description && (
							<p className="text-sm text-muted-foreground line-clamp-1">
								{project.description}
							</p>
						)}
					</div>
				</div>
				<div className="flex items-center gap-2 shrink-0">
					<ThemeToggle />
					<HeaderProfile />
				</div>
			</header>

			{/* ── Row 1: KPI cards ── */}
			<div className="grid grid-cols-12 gap-4">
				{/* Budget gauge */}
				<div className="col-span-12 sm:col-span-6 lg:col-span-3 rounded-xl border bg-card shadow-sm p-5 flex flex-col items-center justify-center gap-1">
					<p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1">
						Budget Health
					</p>
					<BudgetGauge
						pct={financials.spentPercentage}
						spent={financials.totalApproved}
						budget={project.budgetLimit}
						currency={project.currency}
					/>
				</div>

				{/* Approved */}
				<div className="col-span-6 sm:col-span-3 lg:col-span-3 rounded-xl border bg-card shadow-sm p-5 flex flex-col justify-between">
					<div className="flex items-center justify-between">
						<span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
							Approved
						</span>
						<div className="h-7 w-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
							<CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
						</div>
					</div>
					<div className="mt-3">
						<p className="text-xl font-black tabular-nums text-emerald-600 dark:text-emerald-400 leading-none">
							{formatCurrency(financials.totalApproved, project.currency)}
						</p>
						<p className="text-[11px] text-muted-foreground mt-1.5">
							{financials.approvedHours} hrs · {financials.counts.active}{' '}
							sessions
						</p>
					</div>
				</div>

				{/* Rejected */}
				<div className="col-span-6 sm:col-span-3 lg:col-span-3 rounded-xl border bg-card shadow-sm p-5 flex flex-col justify-between">
					<div className="flex items-center justify-between">
						<span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
							Rejected
						</span>
						<div className="h-7 w-7 rounded-lg bg-red-500/10 flex items-center justify-center">
							<XCircle className="h-3.5 w-3.5 text-red-500" />
						</div>
					</div>
					<div className="mt-3">
						<p className="text-xl font-black tabular-nums text-red-500 leading-none">
							{formatCurrency(financials.totalRejected, project.currency)}
						</p>
						<p className="text-[11px] text-muted-foreground mt-1.5">
							{financials.counts.rejected} rejected
							{financials.counts.pendingReview > 0 && (
								<span className="ml-2 text-amber-500 font-semibold">
									· {financials.counts.pendingReview} short review
								</span>
							)}
						</p>
					</div>
				</div>

				{/* Team mini-list */}
				<div className="col-span-12 sm:col-span-6 lg:col-span-3 rounded-xl border bg-card shadow-sm p-5 flex flex-col">
					<div className="flex items-center justify-between mb-3">
						<span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
							Team
						</span>
						<div className="h-7 w-7 rounded-lg bg-primary/10 flex items-center justify-center">
							<Users className="h-3.5 w-3.5 text-primary" />
						</div>
					</div>
					<div className="flex-1 space-y-2">
						{freelancerStats.length > 0 ? (
							freelancerStats.slice(0, 4).map((f: any) => (
								<div key={f.userId} className="flex items-center gap-2">
									<div className="h-6 w-6 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary">
										{f.initials}
									</div>
									<span className="text-xs truncate flex-1 text-foreground">
										{f.name}
									</span>
									<span className="text-[10px] font-mono text-muted-foreground tabular-nums">
										{f.approvedHours.toFixed(1)}h
									</span>
								</div>
							))
						) : (
							<p className="text-xs text-muted-foreground">
								No team members yet.
							</p>
						)}
						{freelancerStats.length > 4 && (
							<p className="text-[10px] text-muted-foreground">
								+{freelancerStats.length - 4} more
							</p>
						)}
					</div>
				</div>

				{/* ── Row 2: Charts ── */}

				{/* Daily burn rate */}
				<div className="col-span-12 lg:col-span-7 rounded-xl border bg-card shadow-sm p-5">
					<div className="flex items-center gap-2 mb-4">
						<BarChart3 className="h-4 w-4 text-primary" />
						<h3 className="text-sm font-semibold">Daily Burn Rate</h3>
						<span className="text-[10px] text-muted-foreground">
							last 14 days
						</span>
					</div>
					<ResponsiveContainer width="100%" height={200}>
						<BarChart
							data={dailyActivity}
							barSize={12}
							margin={{ top: 4, right: 4, left: -28, bottom: 0 }}
						>
							<CartesianGrid
								strokeDasharray="3 3"
								stroke="currentColor"
								className="text-muted/20"
								vertical={false}
							/>
							<XAxis
								dataKey="label"
								tick={{ fontSize: 10 }}
								tickLine={false}
								axisLine={false}
								interval={1}
							/>
							<YAxis
								tick={{ fontSize: 10 }}
								tickLine={false}
								axisLine={false}
								tickFormatter={(v) => `${v}h`}
							/>
							<RechartsTip
								content={<BurnTip />}
								cursor={{ fill: 'rgba(99,102,241,0.06)' }}
							/>
							<Bar
								dataKey="hours"
								fill="hsl(var(--primary))"
								radius={[4, 4, 0, 0]}
							/>
						</BarChart>
					</ResponsiveContainer>
				</div>

				{/* Work distribution pie */}
				<div className="col-span-12 lg:col-span-5 rounded-xl border bg-card shadow-sm p-5">
					<div className="flex items-center gap-2 mb-4">
						<TrendingUp className="h-4 w-4 text-primary" />
						<h3 className="text-sm font-semibold">Work Distribution</h3>
					</div>
					{workDistribution.length > 0 ? (
						<div className="flex flex-col items-center gap-4">
							<PieChart width={180} height={160}>
								<Pie
									data={workDistribution}
									cx={90}
									cy={80}
									outerRadius={65}
									innerRadius={35}
									dataKey="value"
									paddingAngle={3}
								>
									{workDistribution.map((_: any, i: number) => (
										<Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
									))}
								</Pie>
								<RechartsTip content={<PieTip />} />
							</PieChart>
							<div className="w-full space-y-1.5">
								{workDistribution.map((d: any, i: number) => (
									<div key={i} className="flex items-center gap-2 text-xs">
										<div
											className="h-2.5 w-2.5 rounded-full shrink-0"
											style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
										/>
										<span className="truncate flex-1 text-foreground">
											{d.fullName}
										</span>
										<span className="font-mono text-muted-foreground tabular-nums">
											{d.hours}h
										</span>
									</div>
								))}
							</div>
						</div>
					) : (
						<div className="flex h-48 flex-col items-center justify-center text-center">
							<TrendingUp className="h-8 w-8 text-muted-foreground/30 mb-2" />
							<p className="text-xs text-muted-foreground">
								No approved work yet.
							</p>
						</div>
					)}
				</div>

				{/* ── Row 3: Leaderboard + Review ── */}

				{/* Freelancer leaderboard */}
				<div className="col-span-12 lg:col-span-5 rounded-xl border bg-card shadow-sm overflow-hidden">
					<div className="px-5 py-4 border-b flex items-center gap-2">
						<Medal className="h-4 w-4 text-primary" />
						<h3 className="text-sm font-semibold">Freelancer Leaderboard</h3>
					</div>
					{freelancerStats.length > 0 ? (
						<ul className="divide-y">
							{freelancerStats.map((f: any, i: number) => {
								const maxHrs = freelancerStats[0].approvedHours || 1;
								const rankColors = [
									'text-amber-500',
									'text-slate-400',
									'text-orange-400',
								];
								const rankLabels = ['1st', '2nd', '3rd'];
								return (
									<li
										key={f.userId}
										className={`px-5 py-3 flex items-center gap-3 cursor-pointer hover:bg-muted/40 transition-colors ${
											focusFl === f.email ? 'bg-primary/5' : ''
										}`}
										onClick={() =>
											setFocusFl((p) => (p === f.email ? null : f.email))
										}
										title="Click to filter sessions by this freelancer"
									>
										<span
											className={`text-[11px] font-black w-6 shrink-0 ${
												rankColors[i] || 'text-muted-foreground'
											}`}
										>
											{rankLabels[i] || `#${i + 1}`}
										</span>
										<div className="h-8 w-8 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-[11px] font-bold text-primary">
											{f.initials}
										</div>
										<div className="flex-1 min-w-0">
											<p className="text-xs font-semibold truncate text-foreground">
												{f.name}
											</p>
											<div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
												<div
													className="h-full rounded-full bg-primary transition-all duration-700"
													style={{
														width: `${(f.approvedHours / maxHrs) * 100}%`,
													}}
												/>
											</div>
										</div>
										<div className="text-right shrink-0">
											<p className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
												{formatCurrency(f.approvedEarnings, project.currency)}
											</p>
											<p className="text-[10px] text-muted-foreground tabular-nums">
												{f.approvedHours.toFixed(1)} hrs
											</p>
										</div>
									</li>
								);
							})}
						</ul>
					) : (
						<div className="flex h-40 flex-col items-center justify-center text-center p-4">
							<Users className="h-8 w-8 text-muted-foreground/30 mb-2" />
							<p className="text-xs text-muted-foreground">
								No approved sessions yet.
							</p>
						</div>
					)}
				</div>

				{/* Review management */}
				<div className="col-span-12 lg:col-span-7 rounded-xl border bg-card shadow-sm overflow-hidden flex flex-col">
					<div className="px-5 py-3 border-b flex items-center justify-between gap-3">
						<div className="flex items-center gap-2">
							<FileText className="h-4 w-4 text-primary" />
							<h3 className="text-sm font-semibold">Review Sessions</h3>
							{focusFl && (
								<Badge
									variant="secondary"
									className="text-[10px] cursor-pointer"
									onClick={() => setFocusFl(null)}
								>
									{focusFl} ×
								</Badge>
							)}
						</div>
						<div className="flex items-center gap-1 bg-muted/50 rounded-lg p-0.5">
							{(['ALL', 'ACTIVE', 'REJECTED', 'REVIEW'] as const).map((f) => (
								<button
									key={f}
									onClick={() => setFilter(f)}
									className={`px-3 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${
										filter === f
											? f === 'REVIEW'
												? 'bg-amber-500 text-white shadow'
												: 'bg-background shadow text-foreground'
											: 'text-muted-foreground hover:text-foreground'
									}`}
								>
									{f === 'ACTIVE' ? 'Approved' : f === 'REVIEW' ? '⚑ Short' : f}
								</button>
							))}
						</div>
					</div>

					<div className="flex-1 overflow-x-auto">
						<table className="w-full text-xs text-left">
							<thead className="bg-secondary/50 text-muted-foreground border-b text-[10px] uppercase font-semibold">
								<tr>
									<th className="px-4 py-2.5 whitespace-nowrap">Date</th>
									<th className="px-4 py-2.5">Freelancer</th>
									<th className="px-4 py-2.5">Duration</th>
									<th className="px-4 py-2.5 text-right">Cost</th>
									<th className="px-4 py-2.5">Status</th>
									<th className="px-4 py-2.5 text-center">Note</th>
									<th className="sticky right-0 z-20 w-14 px-2 py-2.5 text-right bg-secondary/95 border-l border-border shadow-sm">
										Action
									</th>
								</tr>
							</thead>
							<tbody className="divide-y">
								{displaySessions.length > 0 ? (
									displaySessions.map((s: any) => {
										const isRejected = s.status === 'REJECTED';
										const isPendingReview = s.status === 'PENDING_REVIEW';
										const canReject = ['COMPLETED', 'PENDING_REVIEW'].includes(
											s.status,
										);
										return (
											<tr
												key={s.id}
												className={`transition-colors border-l-2 ${
													isRejected
														? 'border-red-300 dark:border-red-800 bg-background hover:bg-muted/40'
														: isPendingReview
														? 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/70 dark:hover:bg-amber-950/35'
														: 'border-transparent hover:bg-muted/40'
												} ${
													recentlyApprovedId === s.id
														? 'animate-in fade-in zoom-in-95 duration-500 bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-400'
														: ''
												}`}
											>
												<td className="px-4 py-2.5 whitespace-nowrap">
													<p className="font-medium text-foreground tabular-nums">
														{new Date(s.startTime).toLocaleDateString('en-US', {
															month: 'short',
															day: 'numeric',
															year: 'numeric',
														})}
													</p>
													<p className="text-[10px] text-muted-foreground/70">
														{new Date(s.startTime).toLocaleTimeString('en-US', {
															hour: '2-digit',
															minute: '2-digit',
														})}
													</p>
												</td>
												<td className="px-4 py-2.5 font-medium text-foreground truncate max-w-[100px]">
													{s.user.fullName}
												</td>
												<td className="px-4 py-2.5 text-muted-foreground font-mono">
													{formatDuration(s.durationSeconds)}
												</td>
												<td
													className={`px-4 py-2.5 text-right font-semibold font-mono tabular-nums ${
														isRejected
															? 'line-through text-red-400/70 dark:text-red-500/60'
															: isPendingReview
															? 'text-amber-600 dark:text-amber-400'
															: 'text-emerald-600 dark:text-emerald-400'
													}`}
												>
													+{formatCurrency(s.localAmount, s.localCurrencyCode)}
												</td>
												<td className="px-4 py-2.5">
													{isRejected ? (
														<Badge className="text-[10px] bg-destructive/12 text-destructive border border-destructive/25 dark:bg-destructive/20 dark:text-red-300 dark:border-destructive/35 font-semibold">
															Rejected
														</Badge>
													) : isPendingReview ? (
														<Badge
															className="text-[10px] bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/70 cursor-pointer font-semibold"
															onClick={() =>
																setViewJustification({
																	id: s.id,
																	note:
																		s.shortSessionNote?.trim() ||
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
																recentlyApprovedId === s.id
																	? 'animate-pulse'
																	: ''
															}`}
														>
															Approved
														</Badge>
													)}
												</td>
												<td className="px-4 py-2.5 text-center">
													{isPendingReview ? (
														<Button
															variant="ghost"
															size="icon"
															className="h-6 w-6 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
															onClick={() =>
																setViewJustification({
																	id: s.id,
																	note:
																		s.shortSessionNote?.trim() ||
																		'No justification was provided.',
																})
															}
															title="View freelancer justification"
														>
															<MessageSquare className="h-3.5 w-3.5" />
														</Button>
													) : (
														<span className="text-[10px] text-muted-foreground">
															—
														</span>
													)}
												</td>
												<td
													className={`sticky right-0 z-10 w-14 px-2 py-2.5 text-right border-l border-border shadow-sm ${
														isRejected
															? 'bg-background'
															: isPendingReview
															? 'bg-amber-50 dark:bg-amber-950/30'
															: recentlyApprovedId === s.id
															? 'bg-emerald-50/70 dark:bg-emerald-950/20'
															: 'bg-card'
													}`}
												>
													<div
														className="relative inline-flex justify-end"
														data-action-menu-root="true"
													>
														<Button
															variant="ghost"
															size="icon"
															className="h-7 w-7 text-muted-foreground/70 hover:text-foreground hover:bg-accent"
															onClick={() =>
																setActionMenuId((prev) =>
																	prev === s.id ? null : s.id,
																)
															}
															title="More actions"
														>
															<MoreHorizontal className="h-4 w-4" />
														</Button>
														{actionMenuId === s.id && (
															<div className="absolute right-0 top-8 z-20 w-36 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
																<button
																	type="button"
																	className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed dark:text-emerald-400 dark:hover:bg-emerald-950/30"
																	onClick={() => {
																		setActionMenuId(null);
																		void handleApprove(s.id);
																	}}
																	disabled={
																		!isPendingReview || approvingId === s.id
																	}
																>
																	<Check className="h-3.5 w-3.5" />
																	{approvingId === s.id
																		? 'Approving...'
																		: 'Approve'}
																</button>
																<button
																	type="button"
																	className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed dark:text-red-400 dark:hover:bg-red-950/30"
																	onClick={() => {
																		setActionMenuId(null);
																		setRejectId(s.id);
																	}}
																	disabled={isRejected || !canReject}
																>
																	<XCircle className="h-3.5 w-3.5" />
																	Reject
																</button>
																{isRejected && (
																	<button
																		type="button"
																		className="mt-1 flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-accent"
																		onClick={() => {
																			setActionMenuId(null);
																			setViewReason({
																				id: s.id,
																				reason:
																					s.rejectionReason ||
																					'No reason provided.',
																			});
																		}}
																	>
																		<Eye className="h-3.5 w-3.5" />
																		View reason
																	</button>
																)}
															</div>
														)}
													</div>
												</td>
											</tr>
										);
									})
								) : (
									<tr>
										<td
											colSpan={7}
											className="px-4 py-10 text-center text-xs text-muted-foreground"
										>
											<Clock className="h-6 w-6 mx-auto mb-2 text-muted-foreground/30" />
											No sessions match this filter.
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				</div>
			</div>
			{/* end grid */}

			{/* ── Reject dialog ── */}
			<Dialog
				open={!!rejectId}
				onOpenChange={(o) => {
					if (!o && !rejecting) {
						setRejectId(null);
						setReason('');
					}
				}}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							<AlertTriangle className="h-4 w-4 text-red-500" /> Reject Session
						</DialogTitle>
						<DialogDescription>
							This will void the cost of this session and notify the freelancer.
							Provide a clear reason.
						</DialogDescription>
					</DialogHeader>
					<DialogBody>
						<textarea
							className="w-full rounded-md border bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/50 min-h-[80px]"
							placeholder="e.g. Session lacked a detailed report…"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
						/>
					</DialogBody>
					<DialogFooter>
						<Button
							variant="ghost"
							size="sm"
							disabled={rejecting}
							onClick={() => {
								setRejectId(null);
								setReason('');
							}}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							size="sm"
							disabled={rejecting || !reason.trim()}
							onClick={handleReject}
						>
							{rejecting ? (
								<Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
							) : null}{' '}
							Confirm Rejection
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* ── View rejection reason dialog ── */}
			<Dialog
				open={!!viewReason}
				onOpenChange={(o) => !o && setViewReason(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2">
							<Eye className="h-4 w-4 text-red-500" /> Rejection Reason
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<p className="text-sm text-foreground leading-relaxed">
							{viewReason?.reason}
						</p>
					</DialogBody>
					<DialogFooter>
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setViewReason(null)}
						>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={!!viewJustification}
				onOpenChange={(o) => !o && setViewJustification(null)}
			>
				<DialogContent className="max-w-md">
					<DialogHeader>
						<DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-500">
							<MessageSquare className="h-4 w-4" /> Freelancer Justification
						</DialogTitle>
					</DialogHeader>
					<DialogBody>
						<div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 whitespace-pre-wrap">
							{viewJustification?.note}
						</div>
					</DialogBody>
					<DialogFooter>
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setViewJustification(null)}
						>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
