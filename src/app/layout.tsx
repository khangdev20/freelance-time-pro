import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
	subsets: ['latin'],
	variable: '--font-sans',
	display: 'swap',
});

export const metadata: Metadata = {
	title: 'FreelanceTime Pro',
	description:
		'Specialized time tracking for freelancers and organizations with mandatory reporting and multi-currency support.',
};

import { ReportGuard } from '@/components/timer/report-guard';

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" className={inter.variable} suppressHydrationWarning>
			<body className="min-h-screen bg-background text-foreground antialiased">
				{/*
				 * ReportGuard is the singleton owner of the mandatory post-session
				 * report Dialog. Only one instance is ever mounted in the app.
				 * ProjectWorkspace no longer renders its own Dialog for this purpose.
				 */}
				<ReportGuard />
				{children}
			</body>
		</html>
	);
}
