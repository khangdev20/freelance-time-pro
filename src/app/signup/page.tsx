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
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function SignupPage() {
	const router = useRouter();
	const [email, setEmail] = useState('');
	const [password, setPassword] = useState('');
	const [fullName, setFullName] = useState('');
	const [role, setRole] = useState<'Freelancer' | 'Organisation'>('Freelancer');
	const [companyName, setCompanyName] = useState('');
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleSignup = async (e: React.FormEvent) => {
		e.preventDefault();
		setLoading(true);
		setError(null);

		try {
			// 1. Register with Supabase Auth. Store role + full_name in user_metadata
			//    so that future logins can also resolve the name from metadata without
			//    relying on the session form state.
			const { data, error: signupError } = await supabase.auth.signUp({
				email,
				password,
				options: {
					data: {
						full_name: fullName.trim() || null,
						role,
						company_name: role === 'Organisation' ? companyName.trim() || null : null,
					},
				},
			});

			if (signupError) {
				throw new Error(signupError.message);
			}

			if (!data.session?.access_token) {
				throw new Error(
					'No secure session created. Please confirm your email or check credentials.',
				);
			}

			// 2. ─── Application-Level User Sync (Upsert) ───────────────────────
			// Immediately sync the new user into the `users` database table.
			// The full_name comes from the form (not the email) and is passed
			// explicitly. The sync endpoint sanitizes it and will never fall back
			// to the email address as the name.
			const syncResult = await syncUserToDatabase({
				accessToken: data.session.access_token,
				role,
				fullName: fullName.trim() || null,
				companyName: role === 'Organisation' ? companyName.trim() || null : null,
			});

			if (!syncResult.ok) {
				// Critical during signup: the DB record wasn't created. Clean up the
				// auth session so the user can safely retry registration.
				await supabase.auth.signOut();
				throw new Error(
					syncResult.error ||
						'Failed to initialize identity scope. Your registration was safely aborted. Please try again.',
				);
			}
			// ───────────────────────────────────────────────────────────────────

			// 3. Success – redirect to the dashboard (or a pending redirect target)
			const redirectUrl = new URLSearchParams(window.location.search).get(
				'redirect',
			);
			router.push(redirectUrl || '/');
		} catch (err: any) {
			setError(err.message || 'An unexpected registration error occurred.');
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="flex min-h-screen items-center justify-center bg-background p-4">
			<Card className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 zoom-in duration-300">
				<form onSubmit={handleSignup}>
					<CardHeader>
						<CardTitle className="text-2xl font-bold">
							Create an Account
						</CardTitle>
						<CardDescription>
							Sign up to start managing your projects.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						{error && (
							<div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
								{error}
							</div>
						)}
						<div className="space-y-2">
							<label className="text-sm font-medium">Full Name</label>
							<Input
								type="text"
								placeholder="John Doe"
								value={fullName}
								onChange={(e) => setFullName(e.target.value)}
								required
							/>
						</div>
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
								placeholder="Create a strong password"
								value={password}
								onChange={(e) => setPassword(e.target.value)}
								required
							/>
						</div>

						<div className="space-y-2">
							<label className="text-sm font-medium">I am a...</label>
							<div className="flex gap-4">
								<Button
									type="button"
									variant={role === 'Freelancer' ? 'default' : 'outline'}
									className="w-full"
									onClick={() => setRole('Freelancer')}
								>
									Freelancer
								</Button>
								<Button
									type="button"
									variant={role === 'Organisation' ? 'default' : 'outline'}
									className="w-full"
									onClick={() => setRole('Organisation')}
								>
									Organisation
								</Button>
							</div>
						</div>

						<AnimatePresence>
							{role === 'Organisation' && (
								<motion.div
									initial={{ height: 0, opacity: 0 }}
									animate={{ height: 'auto', opacity: 1 }}
									exit={{ height: 0, opacity: 0 }}
									transition={{ duration: 0.2 }}
									className="overflow-hidden"
								>
									<div className="space-y-2 pt-2 pb-1">
										<label className="text-sm font-medium">Company Name</label>
										<Input
											type="text"
											placeholder="Acme Corp"
											value={companyName}
											onChange={(e) => setCompanyName(e.target.value)}
											required={role === 'Organisation'}
										/>
									</div>
								</motion.div>
							)}
						</AnimatePresence>
					</CardContent>
					<CardFooter className="flex flex-col space-y-4 pt-2">
						<Button
							type="submit"
							className="w-full"
							disabled={loading}
							size="lg"
						>
							{loading ? 'Creating account...' : 'Sign Up'}
						</Button>
						<div className="text-center text-sm text-muted-foreground">
							Already have an account?{' '}
							<a
								href={`/login${
									typeof window !== 'undefined' && window.location.search
										? window.location.search
										: ''
								}`}
								className="text-primary hover:underline font-medium"
							>
								Log in
							</a>
						</div>
					</CardFooter>
				</form>
			</Card>
		</div>
	);
}
