"use client";

import * as React from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

type MotionCardProps = HTMLMotionProps<"div"> & {
  children: React.ReactNode;
  className?: string;
  hoverScale?: number;
};

export function MotionCard({
  children,
  className,
  hoverScale = 1,
  ...props
}: MotionCardProps) {
  return (
    <motion.div
      whileHover={{
        scale: hoverScale,
        y: hoverScale > 1 ? 0 : -2,
        boxShadow:
          "0 10px 40px -10px rgba(0,0,0,0.08), 0 4px 12px -2px rgba(0,0,0,0.04)",
      }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      className={cn(
        "rounded-(--radius-card) border border-border bg-card text-card-foreground shadow-sm",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
}
