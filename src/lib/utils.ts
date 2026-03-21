import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [
    hours.toString().padStart(2, "0"),
    minutes.toString().padStart(2, "0"),
    seconds.toString().padStart(2, "0"),
  ].join(":");
}

const CURRENCY_LOCALE_MAP: Record<string, string> = {
  USD: "en-US",
  EUR: "de-DE",
  VND: "vi-VN",
};

export function formatCurrency(amount: number, currencyCode: string): string {
  const normalizedCurrency = (currencyCode || "USD").toUpperCase();
  const locale = CURRENCY_LOCALE_MAP[normalizedCurrency] || "en-US";
  const minFractionDigits = normalizedCurrency === "VND" ? 0 : 2;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: normalizedCurrency,
    minimumFractionDigits: minFractionDigits,
    maximumFractionDigits: minFractionDigits,
  }).format(amount);
}

export function formatMoneyByProjectCurrency(amount: number, projectCurrency: string): string {
  return formatCurrency(amount, projectCurrency);
}

export function formatCurrencyBreakdown(totalsByCurrency: Record<string, number>): string {
  const entries = Object.entries(totalsByCurrency || {}).filter(([, amount]) => Number.isFinite(amount));
  if (entries.length === 0) return "-";

  return entries
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amount]) => formatCurrency(amount, currency))
    .join(" | ");
}

export function calculateCost(
  durationSeconds: number,
  hourlyRate: number
): number {
  return (durationSeconds / 3600) * hourlyRate;
}
