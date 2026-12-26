import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig, getSupabaseSecretKey } from "./env";

/**
 * Privileged server-only Supabase client (uses SUPABASE_SECRET_KEY / SERVICE_ROLE_KEY).
 * NEVER import this module into any Client Component.
 */
export function createSupabaseAdminClient() {
  const cfg = getSupabasePublicConfig();
  const secretKey = getSupabaseSecretKey();
  if (!cfg || !secretKey) return null;

  return createClient(cfg.url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
