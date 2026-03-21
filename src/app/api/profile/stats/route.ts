import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDb } from "@/db";

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { access_token } = await req.json();
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!
    );
    
    const { data: { user }, error } = await supabase.auth.getUser(access_token);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getDb();
    
    // Using WorkSession as the TimeLogs source of truth
    const sessions = await db.workSession.findMany({
      where: { user: { externalId: user.id }, status: "COMPLETED" },
    });

    const totalSeconds = sessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0);
    const totalHours = Number((totalSeconds / 3600).toFixed(1));
    const uniqueProjects = new Set(sessions.map(s => s.projectId).filter(Boolean)).size;

    return NextResponse.json({ totalHours, projectsCompleted: uniqueProjects });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
