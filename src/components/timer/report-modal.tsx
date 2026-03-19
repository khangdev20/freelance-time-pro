"use client";

import { useState, useEffect, useCallback } from "react";
import { FileText, Send, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTimer } from "@/hooks/use-timer";
import { formatDuration } from "@/lib/utils";

export function ReportModal() {
  const { isPendingReport, currentSession, elapsedSeconds, submitReport } =
    useTimer();
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isPendingReport) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isPendingReport]);

  const handleSubmit = useCallback(() => {
    const trimmed = content.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    const completed = submitReport(trimmed);
    setIsSubmitting(false);

    if (completed) {
      setContent("");
    }
  }, [content, isSubmitting, submitReport]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  if (!isPendingReport || !currentSession) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <div className="relative w-full max-w-lg mx-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="border-b border-slate-200 p-6 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/30">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Session Report Required
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Duration: {formatDuration(elapsedSeconds)}
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
              You must submit a report before starting a new session. Describe
              what you worked on during this session.
            </p>

            <div className="relative">
              <FileText className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="What did you accomplish in this session?"
                className="min-h-[160px] w-full rounded-xl border border-slate-200 bg-slate-50 p-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:border-slate-600 dark:focus:ring-slate-700 resize-none"
                autoFocus
              />
            </div>

            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Press Ctrl+Enter to submit
            </p>
          </div>

          <div className="border-t border-slate-200 p-6 dark:border-slate-700">
            <Button
              onClick={handleSubmit}
              disabled={!content.trim() || isSubmitting}
              size="lg"
              className="w-full"
            >
              <Send className="h-4 w-4" />
              Submit Report & Complete Session
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
