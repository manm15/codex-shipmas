import { targetFor } from "@/lib/request";
import { preset, statsFor } from "@/data/presets";
import { collect } from "@/lib/github";
import { enhance, keyFor } from "@/lib/openai";
import { fallback } from "@/lib/fallback";
export async function POST(req: Request) {
  const t = await targetFor(req);
  if (!t)
    return Response.json(
      { error: "Enter a GitHub handle or owner/repo." },
      { status: 400 },
    );
  const stats = await collect(t).catch(
    () => preset(t.slug) ?? statsFor(t.slug, [], true),
  );
  const base = fallback(stats);
  const canEnhance =
    stats.dataSource === "github_live" && stats.commitsAnalysed > 0;
  return Response.json(
    canEnhance ? await enhance(base, keyFor(req), req.signal) : base,
    { headers: { "Cache-Control": "no-store" } },
  );
}
