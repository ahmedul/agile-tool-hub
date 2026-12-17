import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RETENTION_DAYS: Record<string, number> = { event_storming: 30, user_story_mapping: 30 };

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!cronSecret || authorization !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = getAdminClient();
  if (!supabase) return Response.json({ error: "Durable session storage is not configured." }, { status: 503 });

  const deleted: Record<string, number> = {};
  for (const [toolType, inactivityDays] of Object.entries(RETENTION_DAYS)) {
    const cutoff = new Date(Date.now() - inactivityDays * 24 * 60 * 60 * 1000).toISOString();
    const { count, error } = await supabase.from("collaboration_sessions").delete({ count: "exact" }).eq("tool_type", toolType).lt("updated_at", cutoff);
    if (error) return Response.json({ error: `Could not clean up ${toolType} sessions.` }, { status: 500 });
    deleted[toolType] = count ?? 0;
  }
  if (process.env.STRIPE_ANALYTICS_MODE) {
    const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
    const events = () => supabase.from("stripe_ga4_events").delete({ count: "exact" });
    const unmatched = await events().eq("kind", "refund").eq("state", "pending").lt("created_at", daysAgo(3));
    const expired = await events().lt("created_at", daysAgo(180));
    if (unmatched.error || expired.error) {
      return Response.json({ error: "Could not clean up analytics records." }, { status: 500 });
    }
    deleted.stripe_ga4_events = (unmatched.count ?? 0) + (expired.count ?? 0);
  }
  return Response.json({ deleted, retentionDays: RETENTION_DAYS });
}
