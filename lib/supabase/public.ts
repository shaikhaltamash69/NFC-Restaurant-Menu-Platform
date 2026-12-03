import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAnonKey, getSupabaseUrl, isSupabaseConfigured } from "./env";

/**
 * Stateless public client (no cookies/headers) safe to use inside `'use cache'`
 * functions and `generateStaticParams`. Relies strictly on Supabase RLS anon policies.
 */
export function createPublicClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  return createSupabaseClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
