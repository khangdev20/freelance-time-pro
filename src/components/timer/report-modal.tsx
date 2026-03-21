/**
 * @deprecated — This file is no longer used.
 *
 * The mandatory post-session report modal was refactored into a singleton
 * <ReportGuard> component (src/components/timer/report-guard.tsx) mounted in
 * the root layout. This removed the double-modal bug caused by this component
 * and the ProjectWorkspace inline Dialog both reacting to the same
 * isPendingReport Zustand flag simultaneously on page reload.
 *
 * Safe to delete this file.
 */
export {};
