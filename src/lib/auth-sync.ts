/**
 * Shared application-level auth sync utility.
 * Performs an upsert on the users table after every successful auth event.
 * This is the single source of truth for user data synchronization.
 * NO database triggers are involved.
 */

export interface SyncUserOptions {
  /** The Supabase session access_token for server-side JWT validation */
  accessToken: string;
  /** Role passed explicitly (e.g. from signup form). Falls back to user_metadata. */
  role?: string;
  /** Full name passed explicitly (e.g. from signup form). Falls back to user_metadata. */
  fullName?: string | null;
  /** Company name for Organisation users */
  companyName?: string | null;
}

export interface SyncUserResult {
  ok: boolean;
  error?: string;
}

/**
 * Calls the /api/auth/sync endpoint to upsert the authenticated user
 * into the `users` database table. Should be invoked after every
 * successful sign-in or sign-up event.
 */
export async function syncUserToDatabase(
  opts: SyncUserOptions
): Promise<SyncUserResult> {
  try {
    const res = await fetch('/api/auth/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.accessToken}`,
      },
      body: JSON.stringify({
        role: opts.role ?? undefined,
        fullName: opts.fullName ?? null,
        companyName: opts.companyName ?? null,
      }),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      return {
        ok: false,
        error:
          payload.error ||
          `Sync failed with status ${res.status}`,
      };
    }

    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Network error during user sync',
    };
  }
}
