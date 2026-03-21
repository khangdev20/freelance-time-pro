"use client";

import { useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { MotionCard } from "@/components/ui/motion-card";
import { Button } from "@/components/ui/button";
import { AnimatePresence, motion } from "framer-motion";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DayData {
  day: string;
  date: string;
  hours: number;
}

interface WeeklyChartProps {
  weeklyData?: DayData[];
  monthlyData?: DayData[];
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { value: number; payload: DayData }[];
}) {
  if (!active || !payload?.length) return null;
  const { value, payload: item } = payload[0];
  return (
    <div
      style={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        padding: "8px 14px",
        boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
        backdropFilter: "blur(8px)",
      }}
    >
      <p
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: "var(--primary)",
          margin: 0,
          lineHeight: 1.4,
        }}
      >
        {value} hrs
      </p>
      <p
        style={{
          fontSize: 11,
          color: "var(--muted-foreground)",
          margin: 0,
          lineHeight: 1.4,
        }}
      >
        {item.date}
      </p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const FALLBACK_WEEK: DayData[] = [
  { day: "Mon", date: "", hours: 0 },
  { day: "Tue", date: "", hours: 0 },
  { day: "Wed", date: "", hours: 0 },
  { day: "Thu", date: "", hours: 0 },
  { day: "Fri", date: "", hours: 0 },
  { day: "Sat", date: "", hours: 0 },
  { day: "Sun", date: "", hours: 0 },
];

const FALLBACK_MONTH: DayData[] = [
  { day: "W1", date: "", hours: 0 },
  { day: "W2", date: "", hours: 0 },
  { day: "W3", date: "", hours: 0 },
  { day: "W4", date: "", hours: 0 },
];

const DASHBOARD_SPRING = {
  type: "spring",
  stiffness: 100,
  damping: 20,
} as const;

export function WeeklyChart({
  weeklyData = FALLBACK_WEEK,
  monthlyData = FALLBACK_MONTH,
}: WeeklyChartProps) {
  const [view, setView] = useState<"week" | "month">("week");

  const data = view === "week" ? weeklyData : monthlyData;
  const isEmpty = data.every((d) => d.hours === 0);
  const dataSignature = useMemo(
    () => data.map((entry) => `${entry.day}:${entry.hours}`).join("|"),
    [data]
  );

  // Determine the "today" day label so we can highlight the active bar
  const todayLabel = (() => {
    const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return labels[new Date().getDay()];
  })();

  return (
    <MotionCard className="h-full">
      {/* Card Header */}
      <div className="flex flex-col space-y-1.5 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent">
              <BarChart3 className="h-5 w-5 text-accent-foreground" />
            </div>
            <div>
              <div className="text-lg font-semibold leading-none tracking-tight">
                Activity Analytics
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                Hours worked {view === "week" ? "per day" : "per week"}
              </p>
            </div>
          </div>

          {/* Week / Month toggle */}
          <div className="flex bg-muted/50 p-1 rounded-md">
            <Button
              variant={view === "week" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("week")}
              className="h-7 text-xs px-2"
            >
              Week
            </Button>
            <Button
              variant={view === "month" ? "default" : "ghost"}
              size="sm"
              onClick={() => setView("month")}
              className="h-7 text-xs px-2"
            >
              Month
            </Button>
          </div>
        </div>
      </div>

      {/* Chart Area */}
      <div className="px-4 pb-6 pt-0 w-full" style={{ height: 200 }}>
        <AnimatePresence mode="wait">
          {isEmpty ? (
            <motion.div
              key={`empty-${view}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={DASHBOARD_SPRING}
              className="flex h-full items-center justify-center"
            >
              <p className="text-sm text-muted-foreground opacity-60">
                No activity recorded this {view === "week" ? "week" : "month"} yet.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key={`chart-${view}-${dataSignature}`}
              initial={{ opacity: 0, scaleY: 0.75, y: 12 }}
              animate={{ opacity: 1, scaleY: 1, y: 0 }}
              exit={{ opacity: 0, scaleY: 0.9, y: -8 }}
              transition={DASHBOARD_SPRING}
              style={{ height: "100%", transformOrigin: "bottom center" }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  margin={{ top: 8, right: 4, left: -32, bottom: 0 }}
                  barCategoryGap="35%"
                >
              {/* Subtle horizontal grid lines only */}
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 0"
                strokeOpacity={0.6}
              />

              {/* X-Axis — short day labels, no axis line */}
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: "var(--muted-foreground)",
                  fontSize: 11,
                  fontWeight: 500,
                }}
                dy={6}
              />

              {/* Y-Axis — hidden but still used to scale correctly */}
              <YAxis hide domain={[0, "auto"]} />

              {/* Clean tooltip */}
              <Tooltip
                content={(props) => (
                  <CustomTooltip
                    active={props.active}
                    payload={
                      props.payload as unknown as {
                        value: number;
                        payload: DayData;
                      }[]
                    }
                  />
                )}
                cursor={{ fill: "var(--muted)", opacity: 0.4, radius: 4 }}
              />

              {/* Bars */}
                  <Bar
                    dataKey="hours"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={false}
                  >
                    {data.map((entry, index) => {
                      const isActive =
                        view === "week" && entry.day === todayLabel;
                      const hasData = entry.hours > 0;
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={
                            hasData
                              ? isActive
                                ? "var(--primary)"
                                : "var(--primary)"
                              : "var(--muted)"
                          }
                          fillOpacity={hasData ? (isActive ? 1 : 0.55) : 0.3}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionCard>
  );
}
