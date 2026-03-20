"use client";

import { useState, useCallback, useEffect } from "react";
import { FileText, Send, AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Editor } from "@/components/ui/editor";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { useTimer } from "@/hooks/use-timer";
import { formatDuration } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { usePathname } from "next/navigation";

export function ReportModal() {
  const pathname = usePathname();
  const [userId, setUserId] = useState<string | null>(null);

  // Authenticate to sync with useTimer globally
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUserId(session.user.id);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          setUserId(session.user.id);
        } else {
          setUserId(null);
        }
      }
    );

    return () => authListener.subscription.unsubscribe();
  }, []);

  const {
    isPendingReport,
    currentSession,
    elapsedSeconds,
    isLoading,
    error,
    submitReport,
  } = useTimer(userId);
  const [content, setContent] = useState("");
  const [textLength, setTextLength] = useState(0);

  const handleSubmit = useCallback(async () => {
    if (textLength < 50 || isLoading) return;

    const completed = await submitReport(content);
    if (completed) {
      setContent("");
      setTextLength(0);
    }
  }, [content, textLength, isLoading, submitReport]);

  // If we are actively within a designated Project Bento Grid Workspace, the Grid inherently acts as the lock.
  if (pathname?.startsWith("/projects/")) return null;

  if (!currentSession) return null;

  const charsNeeded = Math.max(0, 50 - textLength);
  const isSubmitDisabled = charsNeeded > 0 || isLoading;

  return (
    <Dialog open={isPendingReport}>
      <DialogContent showClose={false} overlayClassName="backdrop-blur-[12px] bg-black/60">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/10">
              <AlertTriangle className="h-5 w-5 text-warning" />
            </div>
            <div>
              <DialogTitle>Session Report Required</DialogTitle>
              <DialogDescription>
                Duration: {formatDuration(elapsedSeconds)}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogBody>
          <p className="mb-4 text-sm text-muted-foreground">
            You must submit a report before starting a new session. Describe
            what you worked on during this session (minimum 50 characters).
          </p>

          <div className="relative">
            <Editor
              value={content}
              onChange={(html, text) => {
                setContent(html);
                setTextLength(text.trim().length);
              }}
              placeholder="What did you accomplish in this session?"
              disabled={isLoading}
            />
          </div>

          <div className="mt-2 flex justify-between items-center text-xs">
            <span className={charsNeeded > 0 ? "text-warning font-medium" : "text-emerald-500 font-medium"}>
              {textLength} / 50 characters minimum
            </span>
          </div>

          {error && (
            <p className="mt-2 text-xs text-destructive">{error}</p>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitDisabled}
            size="lg"
            className="w-full"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {isLoading 
              ? "Submitting…" 
              : charsNeeded > 0 
                ? `Write ${charsNeeded} more characters` 
                : "Submit Report & Complete Session"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
