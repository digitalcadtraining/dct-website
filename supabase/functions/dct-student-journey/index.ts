import { createClient } from "npm:@supabase/supabase-js@2";

const ENDPOINT = "https://backend.aisensy.com/campaign/t1/api/v2";
const MAX_PER_RUN = 20;
const kinds = ["CAREER_PROFILE", "CATIA_INSTALLATION"] as const;
type Kind = typeof kinds[number];
type Candidate = { student_id: string; kind: Kind; destination: string; student_name: string };
type EnvReader = (name: string) => string | undefined;
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

function configuration(env: EnvReader) {
  const apiKey = env("AISENSY_API_KEY");
  // Explicitly configure the approved career template's variables before enabling.
  // [] = no variables; ["student_name"] = name only; form_url only for body variables.
  const raw = env("DCT_CAREER_PROFILE_PARAMS");
  if (!apiKey || raw === undefined) throw new Error("Missing journey configuration");
  let tokens: unknown;
  try { tokens = JSON.parse(raw); } catch { throw new Error("Invalid journey parameters"); }
  if (!Array.isArray(tokens) || tokens.some(t => !["student_name", "form_url"].includes(t))) {
    throw new Error("Invalid journey parameters");
  }
  const formUrl = env("DCT_CAREER_FORM_URL");
  if (tokens.includes("form_url") && (!formUrl || !/^https:\/\/(forms\.gle\/|docs\.google\.com\/forms\/)/.test(formUrl))) {
    throw new Error("Missing valid Google Form URL");
  }
  return { apiKey, tokens: tokens as string[], formUrl };
}

function payload(c: Candidate, config: ReturnType<typeof configuration>) {
  const name = (c.student_name.trim() || "Student").slice(0, 256);
  return {
    apiKey: config.apiKey,
    campaignName: c.kind === "CAREER_PROFILE" ? "DCT_CAREER_PROFILE" : "DCT_CATIA_INSTALLATION_CHECK",
    // Full E.164 is required for non-Indian destinations.
    destination: c.destination,
    userName: name,
    templateParams: c.kind === "CAREER_PROFILE"
      ? config.tokens.map(t => t === "student_name" ? name : config.formUrl!)
      : [],
    source: "DCT student journey",
    media: {}, buttons: [], carouselCards: [], location: {}, attributes: {},
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ success: false, message: "Method not allowed" }, 405);
  const secret = Deno.env.get("DCT_NOTIFICATION_SECRET");
  if (!secret || req.headers.get("x-dct-secret") !== secret) return json({ success: false, message: "Unauthorized" }, 401);
  try {
    const body = await req.json();
    if (!["preview", "run"].includes(body?.action)) return json({ success: false, message: "Invalid action" }, 400);
    const enabled = Deno.env.get("DCT_STUDENT_JOURNEY_ENABLED") === "true";
    if (body.action === "run" && !enabled) return json({ success: true, message: "Student journey disabled", sent: 0 });
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const response = await db.rpc("dct_journey_candidates", { p_limit: MAX_PER_RUN }).abortSignal(AbortSignal.timeout(8000));
    if (response.error) return json({ success: false, message: "Journey lookup failed" }, 500);
    const candidates = ((response.data ?? []) as Candidate[]).filter(c =>
      kinds.includes(c.kind) && /^\+[1-9]\d{5,14}$/.test(c.destination));
    if (body.action === "preview") {
      return json({ success: true, mode: "preview", enabled, eligible_in_batch: candidates.length,
        career_profile: candidates.filter(c => c.kind === "CAREER_PROFILE").length,
        installation: candidates.filter(c => c.kind === "CATIA_INSTALLATION").length, whatsapp_sent: false });
    }
    // Fail before reserving messages if provider configuration is missing.
    const config = configuration(name => Deno.env.get(name));
    let accepted = 0, needs_review = 0, skipped = 0, log_errors = 0;
    async function send(c: Candidate) {
      const claim = await db.rpc("dct_journey_claim", {
        p_student_id: c.student_id, p_kind: c.kind, p_destination: c.destination,
      }).abortSignal(AbortSignal.timeout(5000));
      if (claim.error) { log_errors++; return; }
      if (claim.data !== true) { skipped++; return; }
      let provider_status: number | null = null;
      let ok = false;
      try {
        const r = await fetch(ENDPOINT, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload(c, config)), signal: AbortSignal.timeout(8000),
        });
        provider_status = r.status;
        const result = await r.json().catch(() => null);
        // Provider acceptance is NOT delivery. Unknown outcomes require manual review.
        ok = r.ok && (result?.success === true || result?.success === "true");
      } catch { /* A timeout may already have submitted a message. Never auto-retry. */ }
      const update = await db.from("dct_student_journey_queue").update({
        status: ok ? "ACCEPTED" : "NEEDS_REVIEW", provider_status, processed_at: new Date().toISOString(),
      }).eq("student_id", c.student_id).eq("kind", c.kind).eq("destination", c.destination)
        .eq("status", "RESERVED").abortSignal(AbortSignal.timeout(5000));
      if (update.error) log_errors++;
      if (ok) accepted++; else needs_review++;
    }
    for (let i = 0; i < candidates.length; i += 5) {
      const results = await Promise.allSettled(candidates.slice(i, i + 5).map(send));
      log_errors += results.filter(r => r.status === "rejected").length;
    }
    return json({ success: true, eligible_in_batch: candidates.length, accepted, needs_review, skipped, log_errors });
  } catch {
    return json({ success: false, message: "Journey request failed; check configuration" }, 500);
  }
});
