'use client';

import { Button } from '@/components/ui/button';
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { supabase } from '@/lib/supabase';
import { formatCurrency } from '@/lib/utils';
import { Briefcase, CheckCircle, Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { acceptInvitation, getInvitationDetails } from './actions';

function JoinContent() {
	const searchParams = useSearchParams();
	const token = searchParams.get('token');
	const router = useRouter();

	const [loading, setLoading] = useState(true);
	const [user, setUser] = useState<any>(null);
	const [inviteData, setInviteData] = useState<any>(null);
	const [error, setError] = useState<string | null>(null);
	const [accepting, setAccepting] = useState(false);

	useEffect(() => {
		if (!token) {
			setError('No invitation token provided.');
			setLoading(false);
			return;
		}

		supabase.auth.getSession().then(({ data: { session } }) => {
			if (!session?.user) {
				// Redirect to signup, passing the token
				window.location.href = `/signup?redirect=/join?token=${token}`;
				return;
			}

			setUser(session.user);

			getInvitationDetails(token).then((res) => {
				if (res.error) {
					setError(res.error);
				} else {
					setInviteData(res);
				}
				setLoading(false);
			});
		});
	}, [token]);

	const handleAccept = async () => {
		if (!token || !user) return;
		setAccepting(true);
		const res = await acceptInvitation(token, user.id);
		if (res.error) {
			setError(res.error);
			setAccepting(false);
		} else {
			router.push('/freelancer');
		}
	};

	if (loading) {
		return (
			<div className="flex h-screen items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-primary" />
			</div>
		);
	}

	if (error) {
		return (
			<div className="flex h-screen items-center justify-center p-4">
				<Card className="max-w-md text-center w-full shadow-lg border-destructive/20">
					<CardHeader>
						<CardTitle className="text-destructive">Invitation Error</CardTitle>
					</CardHeader>
					<CardContent>{error}</CardContent>
					<CardFooter>
						<Button onClick={() => router.push('/')} className="w-full">
							Go to Dashboard
						</Button>
					</CardFooter>
				</Card>
			</div>
		);
	}

	return (
		<div className="flex h-screen items-center justify-center p-4 bg-muted/30">
			<Card className="w-full max-w-md shadow-lg border-primary/20 animate-in fade-in zoom-in duration-300">
				<CardHeader className="text-center space-y-4">
					<div className="mx-auto bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center text-primary shadow-sm">
						<Briefcase className="h-8 w-8" />
					</div>
					<CardTitle className="text-2xl font-bold">
						Project Invitation
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4 text-center">
					<p className="text-muted-foreground text-sm">
						You have been invited to join a project as a freelancer.
					</p>
					<div className="bg-card border rounded-lg p-4 space-y-3 shadow-sm">
						<div className="flex justify-between items-center text-sm">
							<span className="text-muted-foreground">Project:</span>
							<span className="font-semibold text-foreground tracking-tight">
								{inviteData?.projectName}
							</span>
						</div>
						<div className="flex justify-between items-center text-sm">
							<span className="text-muted-foreground">Organisation:</span>
							<span className="font-semibold">{inviteData?.orgName}</span>
						</div>
						<div className="flex justify-between items-center text-sm border-t pt-2 mt-2">
							<span className="text-muted-foreground">Offered Rate:</span>
							<span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums text-base">
								{formatCurrency(
									inviteData?.hourlyRate || 0,
									inviteData?.currency || 'USD',
								)}
								/hr
							</span>
						</div>
					</div>
					{user?.email !== inviteData?.invitedEmail && (
						<p className="text-xs text-amber-600 dark:text-amber-500 bg-amber-100 dark:bg-amber-900/30 p-2.5 rounded-md text-left leading-relaxed">
							Note: This invitation was sent to{' '}
							<strong>{inviteData?.invitedEmail}</strong>, but you are logged in
							as <strong>{user?.email}</strong>. You can still accept it to
							continue.
						</p>
					)}
				</CardContent>
				<CardFooter className="flex gap-4">
					<Button
						variant="outline"
						className="w-full"
						onClick={() => router.push('/')}
					>
						Decline
					</Button>
					<Button
						className="w-full"
						disabled={accepting}
						onClick={handleAccept}
					>
						{accepting ? (
							<Loader2 className="h-4 w-4 animate-spin mr-2" />
						) : (
							<CheckCircle className="h-4 w-4 mr-2" />
						)}
						Accept Invite
					</Button>
				</CardFooter>
			</Card>
		</div>
	);
}

export default function JoinPage() {
	return (
		<Suspense fallback={
			<div className="flex h-screen items-center justify-center">
				<Loader2 className="h-8 w-8 animate-spin text-primary" />
			</div>
		}>
			<JoinContent />
		</Suspense>
	);
}
