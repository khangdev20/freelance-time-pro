'use client';

import { syncUserToDatabase } from '@/lib/auth-sync';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getUserRole } from './actions';

export default function RootPage() {
	const router = useRouter();

	useEffect(() => {
		const bootstrap = async () => {
			const { data: { session }, error } = await supabase.auth.getSession();

			if (error || !session) {
				router.push('/login');
				return;
			}

			const { user } = session;

			// ─── Ensure user is synced to the database ───────────────────────────
			// Run a non-blocking upsert on every landing so the DB stays in sync
			// with the latest auth metadata. This handles returning users who signed
			// up before the sync logic was introduced, or OAuth users whose metadata
			// may have changed. Full name is strictly read from user_metadata.
			const metadataFullName =
				user.user_metadata?.full_name ||
				user.user_metadata?.name ||
				null;

			// Fire-and-forget: we don't block routing on this result.
			syncUserToDatabase({
				accessToken: session.access_token,
				fullName: metadataFullName,
				role: user.user_metadata?.role,
				companyName: user.user_metadata?.company_name,
			}).catch((err) => {
				console.warn('[Root Sync Warning]:', err);
			});
			// ─────────────────────────────────────────────────────────────────────

			try {
				const role = await getUserRole(user.id);
				if (role === 'Organisation') {
					router.push('/organisation');
				} else {
					router.push('/freelancer');
				}
			} catch {
				router.push('/freelancer');
			}
		};

		bootstrap();
	}, [router]);

	return (
		<div className="flex h-screen items-center justify-center bg-background text-foreground">
			<div className="flex flex-col items-center gap-4">
				<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
				<p className="text-sm font-medium text-muted-foreground animate-pulse">
					Loading workspace...
				</p>
			</div>
		</div>
	);
}
