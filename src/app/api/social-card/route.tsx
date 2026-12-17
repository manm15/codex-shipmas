import { ImageResponse } from "next/og";
import { parseTarget } from "@/lib/target";
import { collect } from "@/lib/github";
import { fallback } from "@/lib/fallback";
import { preset, statsFor } from "@/data/presets";

export async function GET(req: Request) {
  const target = parseTarget(new URL(req.url).searchParams.get("target"));
  let score = "NO DATA";
  let source = "No verified commits";
  if (target) {
    try {
      const stats = await collect(target).catch(() => preset(target.slug) ?? statsFor(target.slug, [], true));
      if (stats.commitsAnalysed > 0) {
        score = `${fallback(stats).score} / 100`;
        source = stats.dataSource === "github_live" ? "Based on public GitHub activity" : "Demo or cached audit";
      }
    } catch { /* Keep the no-data label. */ }
  }
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#123f36", color: "#fff8e8", border: "20px solid #e4c77f", fontFamily: "serif" }}>
      <div style={{ display: "flex", color: "#e4c77f", fontSize: 28, letterSpacing: 5 }}>✦ NORTH POLE GIT AUDIT ✦</div>
      <div style={{ display: "flex", fontSize: 76, fontWeight: 700, marginTop: 35 }}>Naughty or Nice?</div>
      <div style={{ display: "flex", fontSize: 40, marginTop: 15 }}>{target?.slug ?? "Shipmas"}</div>
      <div style={{ display: "flex", color: "#f3c969", fontSize: 64, fontWeight: 700, marginTop: 25 }}>{score}</div>
      <div style={{ display: "flex", fontSize: 24, marginTop: 22 }}>{source}</div>
      <div style={{ display: "flex", color: "#e4c77f", fontSize: 25, marginTop: 35 }}>✦ ✦ ✦</div>
    </div>, { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" } },
  );
}
