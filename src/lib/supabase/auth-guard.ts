import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export interface AuthContext {
  configured: boolean;
  userId: string | null;
  userEmail: string | null;
}

/**
 * Returns authentication status for Server Components.
 * When Supabase is configured and no user is logged in, redirects to /login.
 */
export async function getAuthContext(options: { redirectIfUnauthenticated?: boolean } = {}): Promise<AuthContext> {
  if (!isSupabaseServerConfigured()) {
    return { configured: false, userId: null, userEmail: null };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && options.redirectIfUnauthenticated) {
    redirect("/login");
  }

  return {
    configured: true,
    userId: user?.id ?? null,
    userEmail: user?.email ?? null,
  };
}

/**
 * Ensures an authenticated Supabase client inside Server Actions.
 */
export async function requireAuthenticatedClient() {
  if (!isSupabaseServerConfigured()) {
    throw new Error(
      "Database is not configured yet. Add your Supabase URL and Anon Key to .env.local."
    );
  }
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  return { supabase, user };
}
