"use client";

import { useEffect, useState } from "react";
import { buildShareUrl } from "@/lib/shareCard";

export default function ReadmeBadge({ target, collectible }: { target: string; collectible?: string | null }) {
  const [base, setBase] = useState(process.env.NEXT_PUBLIC_SHIPMAS_URL || "");
  const [status, setStatus] = useState("");
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    if (!process.env.NEXT_PUBLIC_SHIPMAS_URL) setBase(window.location.origin);
  }, []);
  const query = new URLSearchParams({ target, ...(collectible ? { collectible } : {}) });
  const path = `/api/badge?${query}`;
  let markdown = "";
  let isPrivate = false;
  try {
    const address = new URL(base);
    if (address.protocol === "https:" || address.protocol === "http:") {
      isPrivate = /(^localhost$|^127\.|^\[::1\]$|preview\.chatgpt\.site$)/i.test(address.hostname);
      markdown = `[![Shipmas GitHub score](${new URL(path, address.origin).href})](${buildShareUrl(address.origin, target)})`;
    }
  } catch { /* Show the placeholder until the URL is complete. */ }

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setStatus("Markdown copied.");
    } catch {
      setStatus("Select and copy the Markdown below.");
    }
  }

  return (
    <section className="readme-badge" aria-label="README badge">
      <h3>Live GitHub score badge</h3>
      {origin && <img src={path} alt="Preview of your Shipmas score badge" width={360} height={76} />}
      <p>Copy the Markdown into your README. GitHub refreshes the score when it re-fetches the image.</p>
      <label htmlFor="badge-origin">Public Shipmas URL</label>
      <input id="badge-origin" value={base} onChange={e => { setBase(e.target.value); setStatus(""); }} placeholder="https://your-shipmas-app.example" />
      {isPrivate && <p className="badge-note">This is a private or local preview. Use the public app URL for GitHub.</p>}
      <textarea aria-label="Badge Markdown" readOnly value={markdown} rows={3} onFocus={event => event.currentTarget.select()} />
      <button type="button" className="primary-button" disabled={!markdown} onClick={() => void copy()}>Copy Markdown</button>
      <span aria-live="polite">{status}</span>
    </section>
  );
}
