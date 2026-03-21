'use client';

import { Button } from '@/components/ui/button';
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { syncUserToDatabase } from '@/lib/auth-sync';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function LoginPage() {
	const router = useRouter();
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleLogin = async (e: React.FormEvent) => {
		e.preventDefault();
		setLoading(true);
		setError(null);

		try {
			const { data, error: loginError } = await supabase.auth.signInWithPassword({
				email,
				password,
			});

			if (loginError) throw new Error(loginError.message);
			if (!data.session) throw new Error('No session returned after login.');

			// ─── Application-Level User Sync (Upsert) ───────────────────────────
			// Immediately after a successful sign-in, we sync the authenticated user
			// into the `users` database table. This ensures the DB is always up-to-date
			// with the latest auth metadata and never relies on DB triggers.
			// The full_name is sourced strictly from user_metadata – never from email.
			const { user, session } = data;
			const metadataFullName =
				user.user_metadata?.full_name ||
				user.user_metadata?.name ||
				null;

			const syncResult = await syncUserToDatabase({
				accessToken: session.access_token,
				fullName: metadataFullName,
				role: user.user_metadata?.role,
				companyName: user.user_metadata?.company_name,
			});

			if (!syncResult.ok) {
				// Non-fatal: log but do NOT block the user from accessing the app.
				// The profile may already exist in the DB from a previous sync.
				console.warn('[Login Sync]: User sync warning –', syncResult.error);
			}
			// ────────────────────────────────────────────────────────────────────

			const redirectUrl = new URLSearchParams(window.location.search).get(
				'redirect',
			);
			router.push(redirectUrl || '/');
		} catch (err: any) {
			setError(err.message || 'Failed to log in.');
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="flex min-h-screen items-center justify-center bg-background p-4">
			<Card className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 zoom-in duration-300">
				<form onSubmit={handleLogin}>
					<CardHeader>
						<CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
						<CardDescription>Log in to access your dashboard.</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						{error && (
							<div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
								{error}
							</div>
						)}
						<div className="space-y-2">
							<label className="text-sm font-medium">Email Address</label>
							<Input
								type="email"
								placeholder="name@example.com"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								required
							/>
						</div>
						<div className="space-y-2">
							<label className="text-sm font-medium">Password</label>
							<Input
								type="password"
								placeholder="Your password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								required
							/>
						</div>
					</CardContent>
					<CardFooter className="flex flex-col space-y-4 pt-2">
						<Button
							type="submit"
							className="w-full"
							disabled={loading}
							size="lg"
						>
							{loading ? 'Logging in...' : 'Log In'}
						</Button>
						<div className="text-center text-sm text-muted-foreground">
							Don&apos;t have an account?{' '}
							<a
								href={`/signup${
									typeof window !== 'undefined' && window.location.search
										? window.location.search
										: ''
								}`}
								className="text-primary hover:underline font-medium"
							>
								Sign up
							</a>
						</div>
					</CardFooter>
				</form>
			</Card>
		</div>
	);
}
