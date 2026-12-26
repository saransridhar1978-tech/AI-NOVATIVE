import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "./env";

let cachedClient: ReturnType<typeof createBrowserClient> | null = null;

/**
 * Returns a memoized browser Supabase client when env vars are configured,
 * or null in offline preview mode.
 */
export function createSupabaseBrowserClient() {
  const cfg = getSupabasePublicConfig();
  if (!cfg) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(cfg.url, cfg.publishableKey);
  }
  return cachedClient;
}
