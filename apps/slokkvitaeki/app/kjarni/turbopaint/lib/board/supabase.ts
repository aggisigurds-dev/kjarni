import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Sama Supabase-verkefni og allt vistkerfið (osfdzskyvisifcwyjkuk).
// Publishable-lykillinn er opinber í hönnun (sami lykill liggur í js/config.js
// á slokkvitaeki.netlify.app); env-breytur yfirskrifa ef þær eru settar.
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://osfdzskyvisifcwyjkuk.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_YVpznM5EK01qOdevQwOcIg_rMjTkT7f";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

/** Slóð Supabase-verkefnisins (t.d. til að sannreyna að niðurstöðuskrá sé í okkar geymslu). */
export function supabaseUrl() {
  return SUPABASE_URL;
}

export function assetPublicUrl(assetId: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/turbopaint/${assetId}.png`;
}

/** Uppfærir röð borðs með beiðni sem lifir af lokun flipans (keepalive), AÐEINS beri hún enn tímann `kl`. Skilar null sé
 * efnið of stórt fyrir slíka beiðni (vafrinn leyfir 64 KB), annars hvort röðin uppfærðist. */
export function uppfaeraRodVidLokun(id: string, kl: string, gogn: Record<string, unknown>): Promise<boolean> | null {
  const body = JSON.stringify({ ...gogn, deleted: false });
  if (!kl || new Blob([body]).size > 60_000) return null;
  const q = new URLSearchParams({ id: `eq.${id}`, updated_at: `eq.${kl}`, deleted: "eq.false", select: "id" });
  return fetch(`${SUPABASE_URL}/rest/v1/turbopaint_boards?${q}`, {
    method: "PATCH",
    keepalive: true,
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", Prefer: "return=representation" },
    body,
  })
    .then(async (r) => r.ok && ((await r.json()) as unknown[]).length === 1)
    .catch(() => false);
}
