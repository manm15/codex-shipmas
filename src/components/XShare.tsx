"use client";

import { useEffect, useState } from "react";
import { buildShareUrl } from "@/lib/shareCard";

export default function XShare({ target }: { target: string }) {
  const [base, setBase] = useState(process.env.NEXT_PUBLIC_SHIPMAS_URL || "");
  useEffect(() => { if (!process.env.NEXT_PUBLIC_SHIPMAS_URL) setBase(window.location.origin); }, []);
  let shareUrl = "";
  let privatePreview = false;
  try {
    const url = new URL(base);
    if (url.protocol === "http:" || url.protocol === "https:") {
      privatePreview = /(^localhost$|^127\.|^\[::1\]$|preview\.chatgpt\.site$)/i.test(url.hostname);
      shareUrl = buildShareUrl(url.origin, target);
    }
  } catch { /* Wait for a valid URL. */ }
  const intent = new URL("https://twitter.com/intent/tweet");
  intent.searchParams.set("text", `See ${target}'s North Pole Git audit 🎄`);
  intent.searchParams.set("url", shareUrl);
  return (
    <section className="x-share" aria-label="Share on X">
      {shareUrl && <a className="quiet-button" href={intent.href} target="_blank" rel="noopener noreferrer">Share on X ↗</a>}
      <details>
        <summary>Link &amp; image</summary>
        <label htmlFor="x-share-origin">Public Shipmas URL</label>
        <input id="x-share-origin" value={base} onChange={event => setBase(event.target.value)} placeholder="https://your-shipmas-app.example" />
        {privatePreview && <p>Use a public app URL so others can open the audit and X can load the preview.</p>}
        <a href={`/api/social-card?${new URLSearchParams({ target })}`} download="shipmas-audit.png">Download share image</a>
      </details>
    </section>
  );
}
