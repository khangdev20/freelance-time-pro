import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FreelanceTime Pro",
  description:
    "Specialized time tracking for freelancers and organizations with mandatory reporting and multi-currency support.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-slate-50 antialiased dark:bg-slate-950">
        {children}
      </body>
    </html>
  );
}
