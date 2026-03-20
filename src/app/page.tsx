"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { getUserRole } from "./actions";

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error || !session) {
        router.push("/login");
        return;
      }
      
      const externalId = session.user.id;
      getUserRole(externalId).then((role) => {
        if (role === "Organisation") {
          router.push("/organisation");
        } else {
          router.push("/freelancer");
        }
      }).catch(() => {
        router.push("/freelancer"); // fallback
      });
    });
  }, [router]);

  return (
    <div className="flex h-screen items-center justify-center bg-background text-foreground">
      <div className="flex flex-col items-center gap-4">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading workspace...</p>
      </div>
    </div>
  );
}
