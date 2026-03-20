"use client";

import { useEffect, useState, useRef } from "react";
import { User, LogOut, Settings, LayoutDashboard, Building, Clock, ChevronDown, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";
import { useTimer } from "@/hooks/use-timer";
import { useRouter } from "next/navigation";

export function HeaderProfile() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { isRunning, currentSession, isPendingReport } = useTimer(user?.id || null);
  const [activeProjectName, setActiveProjectName] = useState<string>("Active Project");

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const fetchUser = async (sessionUser: any, currentSessionString?: string) => {
      setUser(sessionUser);
      const { data, error } = await supabase.from("users").select("*").eq("external_id", sessionUser.id).single();
      
      if (mounted) {
        if (error || !data) {
          console.warn("[HeaderProfile]: Profile payload constraint. Missing from database. Running Fallback Sync...", error);
          
          if (currentSessionString) {
             try {
                const syncRes = await fetch("/api/auth/sync", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${currentSessionString}`,
                  },
                  body: JSON.stringify({
                    role: sessionUser?.user_metadata?.role || "Freelancer",
                    fullName: sessionUser?.user_metadata?.full_name || sessionUser.email,
                  }),
                });
                
                if (syncRes.ok) {
                   const { data: retryData } = await supabase.from("users").select("*").eq("external_id", sessionUser.id).single();
                   if (retryData) {
                     setProfile(retryData);
                     setLoading(false);
                     return;
                   }
                }
             } catch (fallbackErr) {
                console.error("Fallback Sync Failed:", fallbackErr);
             }
          }

          // Escaping indefinite skeleton lock if manual sync completely crashes
          setProfile({ full_name: sessionUser?.user_metadata?.full_name || sessionUser.email, role: sessionUser?.user_metadata?.role || "Pending Fallback Sync" });
        } else {
          setProfile(data);
        }
        setLoading(false);
      }
    };

    const initialize = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await fetchUser(session.user, session.access_token);
      } else if (mounted) {
        setLoading(false);
      }
    };
    initialize();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        await fetchUser(session.user, session.access_token);
      } else if (mounted) {
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Fetch running project name if a timer is active
  useEffect(() => {
    if (isRunning && currentSession?.projectId && profile?.id) {
      fetch("/api/freelancer/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: profile.id })
      })
      .then(res => res.json())
      .then(data => {
        const found = data.projects?.find((p: any) => p.id === currentSession.projectId);
        if (found) setActiveProjectName(found.name);
      })
      .catch(console.error);
    }
  }, [isRunning, currentSession?.projectId, profile?.id]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  if (loading || (user && !profile)) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 animate-pulse">
        <div className="h-8 w-8 rounded-full bg-secondary" />
        <div className="space-y-1">
          <div className="h-3 w-16 rounded bg-secondary" />
          <div className="h-2 w-12 rounded bg-secondary" />
        </div>
      </div>
    );
  }

  if (!user && !loading) {
    return (
      <div className="flex items-center gap-2">
        <button onClick={() => router.push('/login')} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2">
          Login
        </button>
        <button onClick={() => router.push('/signup')} className="text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors px-4 py-1.5 rounded-lg shadow-sm">
          Sign Up
        </button>
      </div>
    );
  }

  const isFreelancer = profile.role?.toLowerCase() === "freelancer";
  const isOrg = profile.role?.toLowerCase() === "organisation";

  return (
    <div className="flex items-center gap-3">
      {/* Organisation Priority Call-To-Action */}
      {isOrg && (
        <button 
           onClick={() => router.push('/organisation')}
           className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/20 bg-primary/5 text-primary text-sm font-medium hover:bg-primary/10 transition-colors"
        >
          <Building className="h-4 w-4" />
          Manage Projects
        </button>
      )}

      <div className="relative" ref={menuRef}>
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring text-left"
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary overflow-hidden border">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <User className="h-4 w-4 text-muted-foreground" />
            )}
            
            {/* Active Ping Indicator overlaid on avatar if running */}
            {(isRunning || isPendingReport) && isFreelancer && (
              <span className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-card shadow-sm ${isRunning ? 'bg-emerald-500 shadow-emerald-500/50' : 'bg-destructive shadow-destructive/50'}`} />
            )}
          </div>
          
          <div className="hidden sm:block">
            <p className="text-sm font-medium leading-none">{isOrg ? (profile.company_name || profile.full_name || "Organisation") : (profile.full_name || "User")}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{profile.role}</p>
          </div>
          
          {/* Active Timer / Pending Badge beside profile info */}
          {isFreelancer && (
            <>
              {isRunning && (
                <Badge variant="success" className="ml-1 hidden md:flex animate-pulse shadow-sm px-1.5 py-0 text-[10px] h-5 border-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Clock className="mr-1 h-3 w-3" />
                  {activeProjectName}
                </Badge>
              )}
              {isPendingReport && !isRunning && (
                <Badge variant="destructive" className="ml-1 hidden md:flex animate-pulse shadow-sm px-1.5 py-0 text-[10px] h-5 border-0 bg-destructive/15 text-destructive">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Report
                </Badge>
              )}
            </>
          )}

          <ChevronDown className={`ml-1 h-4 w-4 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-56 origin-top-right rounded-xl border border-border bg-popover shadow-lg z-50 overflow-hidden"
          >
            <div className="px-3 py-2 border-b border-border/50 bg-muted/30">
              <p className="text-sm font-medium leading-none">{profile.full_name}</p>
              <div className="flex items-center gap-1.5 mt-2">
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px] h-4 rounded-sm bg-accent">{profile.role}</Badge>
                <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
              </div>
            </div>
            
            <div className="p-1.5 flex flex-col gap-0.5">
              <button
                onClick={() => { router.push("/profile"); setOpen(false); }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground text-left"
              >
                <Settings className="h-4 w-4 text-muted-foreground" />
                Profile Settings
              </button>

              {isFreelancer ? (
                <button
                  onClick={() => { router.push("/"); setOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground text-left"
                >
                  <LayoutDashboard className="h-4 w-4 text-muted-foreground" />
                  Freelancer Dashboard
                </button>
              ) : (
                <button
                  onClick={() => { router.push("/organisation"); setOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground text-left"
                >
                  <Building className="h-4 w-4 text-muted-foreground" />
                  Organisation Projects
                </button>
              )}
            </div>
            
            <div className="border-t border-border/50 p-1.5">
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 transition-colors text-left font-medium"
              >
                <LogOut className="h-4 w-4" />
                Logout Account
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
