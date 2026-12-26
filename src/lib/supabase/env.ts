/**
 * Central Supabase environment detection.
 * Supports modern Supabase Publishable/Secret keys alongside legacy anon/service_role names.
 * Never expose secret/service_role keys via NEXT_PUBLIC_*.
 */

export function getSupabasePublicConfig(): { url: string; publishableKey: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}

export function getSupabaseSecretKey(): string | null {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    null
  );
}

/** Internal synthetic auth domain mapping admin usernames (saran/anusha/varshika) to Supabase Auth emails. */
export const ADMIN_AUTH_DOMAIN =
  process.env.NEXT_PUBLIC_ADMIN_EMAIL_DOMAIN?.trim() || "admins.ainovative.local";

export function adminUsernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${ADMIN_AUTH_DOMAIN}`;
}

export const MEME_STORAGE_BUCKET = "team-memes";
export const ROUND_ASSETS_BUCKET = "round-assets";
export const WEBSITE_ASSETS_BUCKET = "website-assets";
export const FREE_PLAN_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GB Free Plan allowance
