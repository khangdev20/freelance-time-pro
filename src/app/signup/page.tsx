"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { AnimatePresence, motion } from "framer-motion";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"Freelancer" | "Organisation">("Freelancer");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // 1. Sign in sequentially via Supabase mapping
      const { data, error: signupError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signupError) {
        throw new Error(signupError.message);
      }
      
      if (!data.session?.access_token) {
        throw new Error("No secure session created. Please confirm your email or check credentials.");
      }

      // 2. Transmit to Sync server sequentially, passing JWT securely in Authorization header
      const syncRes = await fetch("/api/auth/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
          role,
          fullName,
          companyName: role === "Organisation" ? companyName : null,
        }),
      });

      if (!syncRes.ok) {
        const payload = await syncRes.json().catch(() => ({}));
        
        // Critical: The sync failed. Terminate the active local session gracefully!
        await supabase.auth.signOut();
        
        throw new Error(payload.error || "Failed to initialize identity scope. Your registration was safely aborted. Please try again.");
      }

      // Success, route to dashboard correctly!
      const redirectUrl = new URLSearchParams(window.location.search).get("redirect");
      router.push(redirectUrl || "/");
    } catch (err: any) {
      setError(err.message || "An unexpected registration error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 zoom-in duration-300">
        <form onSubmit={handleSignup}>
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Create an Account</CardTitle>
            <CardDescription>Sign up to start managing your projects.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium">Full Name</label>
              <Input
                type="text"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Email Address</label>
              <Input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Password</label>
              <Input
                type="password"
                placeholder="Create a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">I am a...</label>
              <div className="flex gap-4">
                <Button
                  type="button"
                  variant={role === "Freelancer" ? "default" : "outline"}
                  className="w-full"
                  onClick={() => setRole("Freelancer")}
                >
                  Freelancer
                </Button>
                <Button
                  type="button"
                  variant={role === "Organisation" ? "default" : "outline"}
                  className="w-full"
                  onClick={() => setRole("Organisation")}
                >
                  Organisation
                </Button>
              </div>
            </div>

            <AnimatePresence>
              {role === "Organisation" && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-2 pt-2 pb-1">
                    <label className="text-sm font-medium">Company Name</label>
                    <Input
                      type="text"
                      placeholder="Acme Corp"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required={role === "Organisation"}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4 pt-2">
            <Button type="submit" className="w-full" disabled={loading} size="lg">
              {loading ? "Creating account..." : "Sign Up"}
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <a 
                href={`/login${typeof window !== 'undefined' && window.location.search ? window.location.search : ''}`} 
                className="text-primary hover:underline font-medium"
              >
                Log in
              </a>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
