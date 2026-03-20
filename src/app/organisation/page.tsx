"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getOrgData, createProject, generateInviteLink, rejectSession } from "./actions";
import { getUserRole } from "@/app/actions";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Users, Mail, DollarSign, Building, Clock, FileText, AlertTriangle, Eye } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { formatDuration, formatCurrency } from "@/lib/utils";
import { HeaderProfile } from "@/components/layout/header-profile";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

export default function OrganisationDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [org, setOrg] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // New Project Form
  const [projectName, setProjectName] = useState("");
  const [projectDesc, setProjectDesc] = useState("");
  const [budgetLimit, setBudgetLimit] = useState<number | "">("");
  const [isCreatingProject, setIsCreatingProject] = useState(false);

  // Invite Form
  const [inviteEmail, setInviteEmail] = useState("");
  const [hourlyRate, setHourlyRate] = useState<number | "">("");
  const [inviteProject, setInviteProject] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  // Reject Session Form
  const [rejectingSession, setRejectingSession] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [viewingReason, setViewingReason] = useState<{ id: string; reason: string } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session?.user) {
        setLoading(false);
        router.push("/login");
        return;
      }
      
      setUser(session.user);
      
      let role = await getUserRole(session.user.id);
      
      if (!role) {
        try {
          await fetch("/api/auth/sync", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              role: session.user.user_metadata?.role || "Freelancer",
              fullName: session.user.user_metadata?.full_name || session.user.email,
            }),
          });
          role = await getUserRole(session.user.id);
        } catch (error) {
          console.error("Sync error:", error);
        }
      }

      if (!role || role.toLowerCase() !== "organisation") {
        router.push("/freelancer");
        return;
      }
      
      const orgData = await getOrgData(session.user.id);
      setOrg(orgData);
      setLoading(false);
    });
  }, [router]);

  const refreshOrg = async () => {
    if (!user) return;
    const freshOrg = await getOrgData(user.id);
    setOrg(freshOrg);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName || !budgetLimit) return;
    
    await createProject(org.id, projectName, projectDesc, Number(budgetLimit));
    setProjectName("");
    setProjectDesc("");
    setBudgetLimit("");
    setIsCreatingProject(false);
    await refreshOrg();
  };

  const handleInvite = async (projectId: string, e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setGeneratedLink(null);
    if (!hourlyRate || !inviteEmail) return;

    const res = await generateInviteLink(projectId, inviteEmail, Number(hourlyRate));
    if ('error' in res && res.error) {
       setInviteError(res.error);
    } else if ('token' in res) {
       const origin = typeof window !== 'undefined' ? window.location.origin : '';
       setGeneratedLink(`${origin}/join?token=${res.token}`);
       setHourlyRate("");
       setInviteEmail("");
       await refreshOrg();
    }
  };

  const handleReject = async () => {
    if (!rejectingSession || !rejectReason || !user?.id) return;
    setIsRejecting(true);
    const result = await rejectSession(rejectingSession, rejectReason, user.id);
    if (!result || "error" in result) {
      const message = result && "error" in result ? result.error : "Failed to reject session.";
      alert(message);
      setIsRejecting(false);
      return;
    }
    setRejectingSession(null);
    setRejectReason("");
    setIsRejecting(false);
    await refreshOrg();
  };

  if (loading) return <div className="flex h-screen items-center justify-center">Loading dashboard...</div>;
  if (!user || !org) {
    return (
      <div className="flex h-screen items-center justify-center p-8 text-center text-muted-foreground">
        Access Denied. You must be signed in as an Organisation to view this dashboard.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in zoom-in duration-300">
      <header className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary/70 shadow-lg shadow-primary/20">
            <Building className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold">
            {org.name} <span className="text-primary">Projects</span>
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <Button onClick={() => setIsCreatingProject(!isCreatingProject)}>
            <Plus className="mr-2 h-4 w-4" />
            New Project
          </Button>
          <HeaderProfile />
        </div>
      </header>

      <AnimatePresence>
        {isCreatingProject && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mb-8 overflow-hidden"
          >
            <Card className="border-primary/20 bg-primary/5">
              <form onSubmit={handleCreateProject}>
                <CardHeader>
                  <CardTitle className="text-lg">Create a New Project</CardTitle>
                  <CardDescription>Setup a new project with a total budget for your team.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Project Name</label>
                    <Input
                      placeholder="e.g. Website Redesign"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Description</label>
                    <Input
                      placeholder="Brief description"
                      value={projectDesc}
                      onChange={(e) => setProjectDesc(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Total Budget (USD)</label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="number"
                        placeholder="10000"
                        className="pl-9"
                        value={budgetLimit}
                        onChange={(e) => setBudgetLimit(Number(e.target.value) || "")}
                        required
                        min="1"
                      />
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="justify-end space-x-2">
                  <Button type="button" variant="ghost" onClick={() => setIsCreatingProject(false)}>
                    Cancel
                  </Button>
                  <Button type="submit">Create Project</Button>
                </CardFooter>
              </form>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
        {org.projects.map((project: any) => {
          const approvedSessions = project.workSessions?.filter((s:any) => s.status === "COMPLETED") || [];
          const totalSpent = approvedSessions.reduce((acc: number, s: any) => acc + (s.baseAmount || 0), 0) || 0;
          const budgetLimit = project.budgetLimit || 0;
          const spentPercentage = budgetLimit > 0 ? Math.min((totalSpent / budgetLimit) * 100, 100) : 0;
          
          return (
          <Card key={project.id} className="flex flex-col">
            <CardHeader className="pb-4">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{project.name}</CardTitle>
                  <CardDescription className="mt-1 line-clamp-2">
                    {project.description || "No description provided."}
                  </CardDescription>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className="rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground border">
                    {formatCurrency(budgetLimit, "USD")} Budget
                  </div>
                </div>
              </div>
              
              {/* Financial Progress Bar */}
              <div className="mt-5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-muted-foreground">Total Approved Spent</span>
                  <span className={totalSpent >= budgetLimit ? "text-destructive font-bold" : "text-foreground"}>
                    {formatCurrency(totalSpent, "USD")}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div 
                    className={`h-full transition-all duration-500 ${totalSpent >= budgetLimit ? 'bg-destructive' : 'bg-primary'}`} 
                    style={{ width: `${spentPercentage}%` }}
                  />
                </div>
                <p className="text-[10px] text-right text-muted-foreground">{spentPercentage.toFixed(1)}% consumed</p>
              </div>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col gap-6">
              {/* Team Members */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Users className="h-4 w-4 text-primary" />
                    Team
                  </div>
                  <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground font-medium">{project.members.length}</span>
                </div>
                {project.members.length > 0 ? (
                  <ul className="space-y-2">
                    {project.members.map((member: any) => {
                      const memberPaid = approvedSessions.filter((s: any) => s.userId === member.userId).reduce((acc: number, s: any) => acc + (s.baseAmount || 0), 0) || 0;
                      return (
                      <li key={member.id} className="flex items-center justify-between text-sm bg-accent/50 px-3 py-2 rounded-md">
                        <div className="flex items-center gap-2">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                            {member.user.fullName?.charAt(0) || member.user.email.charAt(0)}
                          </div>
                          <div className="flex flex-col">
                            <span className="truncate max-w-[120px] font-medium leading-none" title={member.user.email}>{member.user.fullName || member.user.email}</span>
                            <span className="text-[10px] text-muted-foreground mt-0.5 font-mono">{formatCurrency(memberPaid, "USD")} paid</span>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-500">${member.hourlyRate}/hr</span>
                      </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
                    No team members yet.
                  </div>
                )}
                
                <AnimatePresence>
                  {inviteProject === project.id ? (
                    <motion.form
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      onSubmit={(e) => handleInvite(project.id, e)}
                      className="overflow-hidden mt-3 space-y-3 rounded-lg border bg-card p-3 shadow-sm border-primary/20"
                    >
                      {inviteError && (
                        <div className="text-xs text-destructive">{inviteError}</div>
                      )}
                      {generatedLink && (
                        <div className="text-xs p-2 bg-primary/10 text-primary border border-primary/20 rounded break-all select-all mb-2 cursor-copy">
                          {generatedLink}
                        </div>
                      )}
                      <div className="space-y-1.5 mb-2">
                        <label className="text-xs font-medium text-muted-foreground">Freelancer Email</label>
                        <div className="relative">
                          <Mail className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                          <Input
                            type="email"
                            required
                            placeholder="freelancer@example.com"
                            className="h-8 pl-8 text-xs"
                            value={inviteEmail}
                            onChange={(e) => setInviteEmail(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-muted-foreground">Hourly Rate ($)</label>
                        <div className="relative">
                          <DollarSign className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                          <Input
                            type="number"
                            required
                            min="1"
                            placeholder="50"
                            className="h-8 pl-8 text-xs font-mono"
                            value={hourlyRate}
                            onChange={(e) => setHourlyRate(Number(e.target.value) || "")}
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs w-full" onClick={() => { setInviteProject(null); setInviteError(null); setGeneratedLink(null); }}>
                          Close
                        </Button>
                        <Button type="submit" size="sm" className="h-7 text-xs w-full">
                           Generate Link
                        </Button>
                      </div>
                    </motion.form>
                  ) : (
                    <Button
                      variant="outline"
                      className="w-full text-xs h-8 text-muted-foreground mt-3 border-dashed"
                      onClick={() => {
                        setInviteProject(project.id);
                        setHourlyRate("");
                        setGeneratedLink(null);
                        setInviteError(null);
                      }}
                    >
                      <Plus className="mr-1 h-3 w-3" />
                      Invite Freelancer
                    </Button>
                  )}
                </AnimatePresence>
              </div>

              {/* Time Logs Table */}
              <div className="flex-1 flex flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <FileText className="h-4 w-4 text-primary" />
                    Submitted Work Logs
                  </div>
                </div>
                
                <div className="flex-1 rounded-md border min-h-[180px] overflow-hidden flex flex-col">
                  {project.workSessions && project.workSessions.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-secondary/50 text-muted-foreground border-b text-[10px] uppercase font-semibold">
                          <tr>
                            <th className="px-3 py-2">Freelancer</th>
                            <th className="px-3 py-2">Time</th>
                            <th className="px-3 py-2 text-right">Cost</th>
                            <th className="px-3 py-2">Status</th>
                            <th className="px-3 py-2 w-[140px] truncate max-w-[140px]">Report</th>
                            <th className="px-3 py-2 text-center">Reason</th>
                            <th className="px-3 py-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y text-[11px]">
                          {project.workSessions.map((session: any) => (
                            <tr key={session.id} className={`transition-colors ${session.status === "REJECTED" ? "bg-red-50/50 dark:bg-red-950/10" : "hover:bg-muted/50"}`}>
                              <td className="px-3 py-2 font-medium truncate max-w-[90px] text-foreground">
                                {session.user?.fullName || "User"}
                              </td>
                              <td className="px-3 py-2 text-muted-foreground font-mono">
                                {formatDuration(session.durationSeconds || 0)}
                              </td>
                              <td className={`px-3 py-2 text-right font-semibold font-mono tabular-nums ${session.status === "REJECTED" ? "line-through text-muted-foreground opacity-50" : "text-emerald-600 dark:text-emerald-500"}`}>
                                +{formatCurrency(session.baseAmount || 0, "USD")}
                              </td>
                              <td className="px-3 py-2">
                                {session.status === "REJECTED" ? (
                                  <Badge variant="destructive" className="text-[10px]">REJECTED</Badge>
                                ) : (
                                  <Badge variant="success" className="text-[10px]">APPROVED</Badge>
                                )}
                              </td>
                              <td className="px-3 py-2 text-muted-foreground truncate max-w-[140px]" title={session.reportContent?.replace(/<[^>]*>?/gm, '')}>
                                {session.reportContent?.replace(/<[^>]*>?/gm, '').trim() || "No report"}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {session.status === "REJECTED" ? (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-red-600 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-950"
                                    onClick={() =>
                                      setViewingReason({
                                        id: session.id,
                                        reason: session.rejectionReason?.trim() || "No rejection reason was provided.",
                                      })
                                    }
                                    title="View rejection reason"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground">-</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {session.status !== "REJECTED" ? (
                                  <Button variant="ghost" size="sm" className="h-6 text-[10px] text-red-600 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-950 px-2 uppercase tracking-wider font-bold" onClick={() => setRejectingSession(session.id)}>
                                    Reject
                                  </Button>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Rejected</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                      <Clock className="h-8 w-8 text-muted-foreground/30 mb-2" />
                      <p className="text-xs text-muted-foreground">No time has been logged against this project yet.</p>
                    </div>
                  )}
                </div>
              </div>

            </CardContent>
          </Card>
        )})}

        {org.projects.length === 0 && !isCreatingProject && (
          <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed py-12 text-center bg-card">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent">
              <Building className="h-6 w-6 text-accent-foreground" />
            </div>
            <h3 className="text-lg font-medium">No projects found</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Get started by creating your first project to invite freelancers and manage budgets.
            </p>
            <Button className="mt-6 shadow-sm" onClick={() => setIsCreatingProject(true)}>
              <Plus className="mr-2 h-4 w-4" /> Create Project
            </Button>
          </div>
        )}
      </div>

      {/* Reject Session Dialog */}
      <Dialog open={!!rejectingSession} onOpenChange={(open) => !open && setRejectingSession(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-500">
              <AlertTriangle className="h-5 w-5" />
              Reject Work Session
            </DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription className="mb-4">
              Please provide a clear reason for rejecting this session. The freelancer will see this feedback, and the cost will be excluded from the approved budget.
            </DialogDescription>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Rejection Reason</label>
              <textarea
                className="w-full min-h-[100px] p-3 text-sm rounded-md border bg-background"
                placeholder="e.g. Incomplete objectives, mismatched requirements..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
          </DialogBody>
          <DialogFooter className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectingSession(null)} disabled={isRejecting}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject} disabled={isRejecting || !rejectReason.trim()}>
              {isRejecting ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewingReason} onOpenChange={(open) => !open && setViewingReason(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-500">
              <AlertTriangle className="h-5 w-5" />
              Rejection Feedback
            </DialogTitle>
          </DialogHeader>
          <DialogBody>
            <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200 whitespace-pre-wrap">
              {viewingReason?.reason}
            </div>
          </DialogBody>
          <DialogFooter className="flex justify-end">
            <Button variant="outline" onClick={() => setViewingReason(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
