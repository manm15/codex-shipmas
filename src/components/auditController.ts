"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Frame, Row, Sheet } from "@/lib/santaFallback";
import type { AuditResponse } from "@/lib/types";
import { SantaAudio } from "@/lib/santaAudio";
import { preset } from "@/data/presets";
import { fallback } from "@/lib/fallback";
import { isFixture, parseTarget } from "@/lib/target";
import { makeSheet } from "@/lib/sheet";

type Beat = Frame["beat"];
const duration: Record<Beat, number> = {
  idle: 6000, waiting: 1400, read: 5200, laugh: 2000,
  naughty: 4000, nice: 8400, result: 6000,
};

function isNice(tier: Sheet["tier"]) {
  return tier === "CERTIFIED_NICE" || tier === "MOSTLY_NICE";
}

function verdict(sheet: Sheet) {
  if (sheet.target.length > 12) return isNice(sheet.tier) ? "Nice! Hop in. This one’s for you!" : "Naughty! No presents this year!";
  return isNice(sheet.tier)
    ? `${sheet.target} is on the nice list! Hop in. This one’s for you!`
    : `${sheet.target} is naughty! No presents this year!`;
}

export function useAuditController({ initialTarget, apiKey, muted }: {
  initialTarget?: string;
  apiKey?: string;
  muted: boolean;
}) {
  const [target, setTarget] = useState(initialTarget ?? "");
  const [result, setResult] = useState<AuditResponse | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [beat, setBeat] = useState<Beat>("idle");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<Frame>({ beat: "idle", t: 0, seconds: 0, talking: 0, reducedMotion: false });
  const started = useRef(0);
  const origin = useRef(0);
  const active = useRef<AbortController | null>(null);
  const audio = useRef<SantaAudio | null>(null);
  const options = useRef({ apiKey, muted });
  const film = useRef<Sheet | null>(null);

  useEffect(() => {
    options.current = { apiKey, muted };
    audio.current?.setMuted(muted);
  }, [apiKey, muted]);

  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { frame.current.reducedMotion = query.matches; };
    update();
    query.addEventListener("change", update);
    return () => {
      query.removeEventListener("change", update);
      active.current?.abort();
      audio.current?.dispose();
      audio.current = null;
    };
  }, []);

  const begin = useCallback((next: Beat, now = performance.now(), announce = true) => {
    const current = film.current;
    started.current = now;
    frame.current.beat = next;
    frame.current.t = 0;
    setBeat(next);
    if (next === "read" && current) {
      const line = current.rows.find(row => row.kind === "commit")?.label ?? "";
      const excerpt = line.length > 44 ? line.slice(0, 43).replace(/\s+\S*$/, "") + "…" : line;
      const reading = excerpt ? `“${excerpt}”` : "Let’s see what we have here.";
      setCaption(reading);
      if (announce) {
        audio.current?.prepareFilm(verdict(current), options.current.apiKey, reading);
        audio.current?.effect("paper");
      }
    } else if (next === "laugh") {
      setCaption("Ho, ho, ho!");
      audio.current?.laugh();
    } else if ((next === "naughty" || next === "nice") && current) {
      setCaption(verdict(current));
      audio.current?.effect("stamp");
      if (next === "nice") audio.current?.effect("sleigh");
      audio.current?.verdict();
    } else {
      setCaption("");
      if (next === "result" || next === "idle") audio.current?.stop();
    }
  }, []);

  const advanceFrame = useCallback((now: number) => {
    if (!origin.current) origin.current = now;
    if (!started.current) started.current = now;
    const state = frame.current;
    const elapsed = Math.max(0, now - started.current);
    const current = state.beat;
    const loop = current === "idle" || current === "waiting" || current === "result";
    state.seconds = (now - origin.current) / 1000;
    state.t = loop ? (elapsed % duration[current]) / duration[current] : Math.min(1, elapsed / duration[current]);
    if (current === "waiting") state.t = Math.min(1, elapsed / duration.waiting);
    state.talking = audio.current?.talking() ?? 0;
    if (loop || state.t < 1) return;
    if (current === "read") begin("laugh", now);
    if (current === "laugh" && film.current) begin(isNice(film.current.tier) ? "nice" : "naughty", now);
    if (current === "nice" || current === "naughty") begin("result", now);
  }, [begin]);

  const unlock = useCallback(() => {
    audio.current ??= new SantaAudio();
    audio.current.setMuted(options.current.muted);
    audio.current.unlock();
  }, []);

  const run = useCallback(async (input: string, gesture: boolean) => {
    const requested = parseTarget(input);
    if (!requested) {
      setError("Use a GitHub username, owner/repo, or GitHub profile URL.");
      return;
    }
    const next = requested.slug;
    if (gesture) unlock();
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    audio.current?.stop();
    film.current = null;
    setSheet(null);
    setResult(null);
    setTarget(next);
    setError(null);
    begin("waiting");
    const opening = new Promise<void>(resolve => window.setTimeout(resolve, duration.waiting));
    const key = options.current.apiKey;
    const body = JSON.stringify({ username: next });
    const headers = { "Content-Type": "application/json" };
    let audit: AuditResponse | undefined;
    let rows: Row[] = [];
    try {
      const pulls = fetch("/api/pulls", {
        method: "POST", headers, body,
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(4500)]),
      }).then(async response => response.ok ? (await response.json()).rows as Row[] : [])
        .catch(() => []);
      const response = await fetch("/api/audit", {
        method: "POST", body, mode: "same-origin", redirect: "error",
        headers: key ? { ...headers, "x-openai-api-key": key } : headers,
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      });
      if (!response.ok) {
        if (response.status === 400) {
          if (!request.signal.aborted) {
            setError("Use a GitHub username, owner/repo, or GitHub profile URL.");
            begin("idle");
          }
          return;
        }
        throw new Error("Audit unavailable");
      }
      audit = await response.json() as AuditResponse;
      rows = audit.stats.dataSource === "github_live" ? await pulls : [];
    } catch {
      if (request.signal.aborted) return;
      const cached = preset(next);
      audit = cached ? fallback(cached) : undefined;
    }
    if (
      process.env.NEXT_PUBLIC_SHIPMAS_SITES_BROWSER === "1" &&
      audit?.stats.dataSource !== "github_live" &&
      !request.signal.aborted &&
      !isFixture(next)
    ) {
      try {
        const github = await import("@/lib/github");
        const browser = { signal: request.signal };
        const stats = await github.collect(requested, browser);
        if (stats.dataSource === "github_live") {
          audit = fallback(stats);
          rows = stats.commitsAnalysed
            ? await github.pulls(requested, {
                signal: AbortSignal.any([request.signal, AbortSignal.timeout(1500)]),
              }).catch(() => [])
            : [];
        }
      } catch {
        // Keep any cached audit when the direct public API is unavailable too.
      }
    }
    if (request.signal.aborted) return;
    if (!audit) {
      setError("Santa couldn’t reach GitHub. Try a demo preset or try again.");
      begin("idle");
      return;
    }
    await opening;
    if (request.signal.aborted) return;
    const nextSheet = makeSheet(audit, rows);
    film.current = nextSheet;
    setResult(audit);
    setSheet(nextSheet);
    begin(audit.stats.commitsAnalysed ? "read" : "result", performance.now(), gesture || !!audio.current);
  }, [begin, unlock]);

  useEffect(() => {
    if (initialTarget) void run(initialTarget, false);
  }, [initialTarget, run]);

  function reset() {
    active.current?.abort();
    film.current = null;
    setSheet(null);
    setResult(null);
    setError(null);
    begin("idle");
  }

  function replay() {
    if (!film.current || !result?.stats.commitsAnalysed) return;
    unlock();
    audio.current?.stop();
    begin("read");
  }

  return {
    target, result, sheet, beat, caption, error, frame, advanceFrame,
    submit: (input: string) => run(input, true),
    skip: () => { if (film.current) begin("result"); },
    replay, reset, unlockSound: unlock,
  };
}
