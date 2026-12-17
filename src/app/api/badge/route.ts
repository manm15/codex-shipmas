import { parseTarget } from "@/lib/target";
import { collect } from "@/lib/github";
import { fallback } from "@/lib/fallback";
import { preset, statsFor } from "@/data/presets";

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[c]!);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = parseTarget(url.searchParams.get("target"));
  let value = "NO DATA";
  let source = "NO VERIFIED COMMITS";
  if (target) {
    try {
      const stats = await collect(target).catch(() => preset(target.slug) ?? statsFor(target.slug, [], true));
      if (stats.commitsAnalysed > 0) {
        value = `${fallback(stats).score} / 100`;
        source = stats.dataSource === "github_live" ? "PUBLIC GITHUB ACTIVITY" : /^(chaos|kind)-elf$/i.test(target.slug) ? "REHEARSAL DEMO" : "CACHED GITHUB SNAPSHOT";
      }
    } catch { value = "UNAVAILABLE"; }
  } else value = "INVALID TARGET";
  const label = target?.slug ?? "Shipmas";
  // Gift identifiers only select a decorative ribbon color.
  const gift = url.searchParams.get("collectible") ?? "";
  const ribbon = gift ? ["#f3c969", "#a9dfc5", "#f5a6a3"][Array.from(gift.slice(0, 100)).reduce((n, c) => n + c.charCodeAt(0), 0) % 3] : "#f3c969";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="76" viewBox="0 0 360 76" role="img" aria-label="${escape(label)} Shipmas score: ${value}"><rect width="360" height="76" rx="12" fill="#123f36"/><path d="M0 51 Q80 34 160 60 T360 46 V76 H0Z" fill="#1a5848"/><g fill="#f9f0d8" opacity=".8"><circle cx="20" cy="15" r="1.5"/><circle cx="155" cy="13" r="1.5"/><circle cx="338" cy="18" r="1.5"/></g><rect x="17" y="27" width="28" height="25" rx="3" fill="#bd4141"/><path d="M31 27v25M17 35h28M31 27c-14 0-12-12-5-9 3 1 5 9 5 9zm0 0c14 0 12-12 5-9-3 1-5 9-5 9z" fill="none" stroke="${ribbon}" stroke-width="3"/><text x="57" y="25" fill="#c9e1d1" font-family="Verdana,sans-serif" font-size="10" font-weight="bold" letter-spacing="1">SHIPMAS · GITHUB SCORE</text><text x="57" y="48" fill="#fff8e8" font-family="Verdana,sans-serif" font-size="15" font-weight="bold">${escape(label.length > 24 ? label.slice(0, 23) + "…" : label)}</text><text x="57" y="64" fill="#c9e1d1" font-family="Verdana,sans-serif" font-size="8" letter-spacing=".8">${source}</text><rect x="250" y="29" width="96" height="27" rx="13.5" fill="#f3c969"/><text x="298" y="47" text-anchor="middle" fill="#173b31" font-family="Verdana,sans-serif" font-size="${value.length > 11 ? 9 : 12}" font-weight="bold">${value}</text></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
