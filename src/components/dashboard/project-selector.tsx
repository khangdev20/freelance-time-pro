"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { MotionCard } from "@/components/ui/motion-card";
import { Briefcase, Building2, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export function ProjectSelector({ projects, loading = false }: { projects: any[], loading?: boolean }) {
  const router = useRouter();

  if (loading) {
    return (
      <MotionCard className="flex flex-col items-center justify-center p-12 min-h-[300px] border-primary/10 shadow-sm w-full h-full">
        <Loader2 className="h-8 w-8 animate-spin text-primary/50 mb-4" />
        <p className="text-muted-foreground text-sm font-medium">Loading your active assignments...</p>
      </MotionCard>
    );
  }

  if (!projects || projects.length === 0) {
    return (
      <MotionCard className="flex flex-col items-center justify-center p-12 min-h-[300px] border-dashed border-2 w-full h-full">
        <Briefcase className="h-10 w-10 text-muted-foreground/50 mb-4" />
        <h3 className="text-lg font-semibold mb-1">No Active Projects</h3>
        <p className="text-muted-foreground text-sm text-center max-w-sm">
          You haven't been assigned to any organization projects yet. Once invited, your project context and specific billing rates will appear here.
        </p>
      </MotionCard>
    );
  }

  return (
    <div className="grid h-full gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((p) => (
        <MotionCard 
          key={p.id} 
          hoverScale={1}
          className="group cursor-pointer flex flex-col justify-between overflow-hidden relative border-border/60 hover:border-primary/50 hover:shadow-md transition-all h-full min-h-[220px]"
          onClick={() => router.push(`/freelancer/projects/${p.id}`)}
        >
          <div className="absolute top-0 inset-x-0 h-1 bg-linear-to-r from-primary/40 to-primary/80 opacity-0 group-hover:opacity-100 transition-opacity" />
          
          <div className="p-6 flex-1">
            <div className="flex items-start justify-between mb-5">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform shadow-sm">
                <Briefcase className="h-6 w-6" />
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Assigned Rate</span>
                <span className="text-xl font-bold tabular-nums text-foreground flex items-center gap-0.5">
                  {formatCurrency(p.hourlyRate, p.currency || "USD")}<span className="text-xs font-normal text-muted-foreground">/hr</span>
                </span>
              </div>
            </div>
            
            <h3 className="text-xl font-bold tracking-tight mb-2 line-clamp-2 leading-tight">{p.name}</h3>
            <div className="flex items-center text-sm text-muted-foreground mt-3">
              <Building2 className="h-4 w-4 mr-2 opacity-70" />
              <span className="truncate font-medium">{p.orgName}</span>
            </div>
          </div>
          
          <div className="bg-secondary/30 px-6 py-4 border-t border-border/50 flex items-center justify-between text-xs font-medium text-muted-foreground group-hover:bg-secondary/60 transition-colors">
            <span>ID: {p.id.split("-")[0]}</span>
            <span className="text-primary group-hover:translate-x-1 transition-transform flex items-center gap-1 font-semibold">
              Open Workspace &rarr;
            </span>
          </div>
        </MotionCard>
      ))}
    </div>
  );
}
