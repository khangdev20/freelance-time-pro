import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FreelanceTime Pro",
  description:
    "Specialized time tracking for freelancers and organizations with mandatory reporting and multi-currency support.",
};

import { ReportModal } from "@/components/timer/report-modal";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ReportModal />
        {children}
      </body>
    </html>
  );
}
