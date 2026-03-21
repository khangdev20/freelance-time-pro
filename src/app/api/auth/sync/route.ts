import { getDb } from "@/db";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

function sanitizeFullName(candidate: unknown, email: string | null): string | null {
  if (typeof candidate !== "string") return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  if (email && trimmed.toLowerCase() === email.toLowerCase()) return null;
  return trimmed;
}

function resolveMetadataFullName(
  bodyFullName: unknown,
  userMetadata: Record<string, unknown> | null | undefined,
  email: string
): string | null {
  const metadataCandidates = [
    userMetadata?.full_name,
    userMetadata?.name,
    userMetadata?.display_name,
    userMetadata?.given_name && userMetadata?.family_name
      ? `${String(userMetadata.given_name)} ${String(userMetadata.family_name)}`
      : null,
  ];

  return (
    sanitizeFullName(bodyFullName, email) ||
    metadataCandidates.map((value) => sanitizeFullName(value, email)).find(Boolean) ||
    null
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const { role, fullName, companyName } = body;

    // Extract access_token from Authorization Bearer header, fallback to body payload
    const authHeader = req.headers.get("authorization");
    const access_token = authHeader ? authHeader.replace("Bearer ", "").trim() : body.access_token;

    if (!access_token) {
      console.warn("[Auth Sync Error]: No Access Token provided in headers or body.");
      return NextResponse.json({ error: "Access token required in Authorization header" }, { status: 400 });
    }

    // Initialize Supabase using the Secure Service Role Key to bypass potential client restrictions
    // and securely validate the token via the admin SDK.
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Validate token
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(access_token);

    if (authError || !user) {
      console.error("[Auth Sync Validation Error]: Unauthorized Token -", authError?.message || "Missing User Payload");
      return NextResponse.json({ error: "Unauthorized: Invalid or expired access token", details: authError?.message }, { status: 401 });
    }

    const { id, email, user_metadata } = user;

    if (!email) {
      console.error("[Auth Sync Error]: Token successfully evaluated, but user account is missing a critical email boundary.");
      return NextResponse.json({ error: "Email missing from authenticated user record" }, { status: 400 });
    }

    // Map Auth metadata safely falling back to the raw JSON body inputs if metadata wasn't populated
    const finalRole = role || user_metadata?.role || "Freelancer";
    const finalFullName = resolveMetadataFullName(
      fullName,
      user_metadata as Record<string, unknown> | undefined,
      email
    );
    const finalCompanyName = companyName || user_metadata?.company_name || null;

    const db = await getDb();

    try {
      // Upsert the user into public.users via Prisma with transaction safety
      const dbUser = await db.$transaction(async (tx) => {

        // Use a strictly decoupled Prisma Upsert querying externalId as the unique parameter
        const u = await tx.user.upsert({
          where: { externalId: id },
          update: {
            email,
            ...(finalFullName !== null ? { fullName: finalFullName } : {}),
            companyName: finalCompanyName,
          },
          create: {
            externalId: id,
            email,
            role: finalRole,
            fullName: finalFullName,
            companyName: finalCompanyName,
          },
        });

        const targetInternalId = u.id;

        // Initialize Organisation node if the user designated themselves as an OrgAdmin
        if (finalRole === "Organisation" && finalCompanyName) {
          const existingOrgMember = await tx.orgMember.findFirst({ where: { userId: targetInternalId } });
          if (!existingOrgMember) {
            const org = await tx.organisation.create({
              data: { name: finalCompanyName },
            });
            await tx.orgMember.create({
              data: {
                userId: targetInternalId,
                orgId: org.id,
                role: "ORG_ADMIN",
              },
            });
          }
        }

        return u;
      });

      console.log(`[Auth Sync Success]: Populated public.users node for user ${id} returning as ${finalRole}`);
      return NextResponse.json({ user: dbUser });

    } catch (txnError: any) {
      console.error("[Auth Sync DB Error]: Transaction constraint violation during Upsert cascade.", {
        message: txnError.message,
        code: txnError.code,
        meta: txnError.meta
      });
      return NextResponse.json({ error: "Database transaction failed updating synced profile", code: txnError.code }, { status: 500 });
    }
  } catch (error: any) {
    console.error("[Auth Sync Critical Failure]: Unhandled execution exception.", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
