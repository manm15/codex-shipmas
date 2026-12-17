"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Row } from "@/lib/santaFallback";
import type { AuditResponse } from "@/lib/types";
import CarolPlayer from "./CarolPlayer";
import SantaStage from "./SantaStage";
import ShareBar from "./ShareBar";
import { useAuditController } from "./auditController";

const keyStorage = "shipmas.openai-key";
const presets = ["torvalds", "openai", "chaos-elf"];
const auditSteps = [
  "Checking 2am commits…",
  "Counting wip messages…",
  "Consulting Santa’s legal team…",
];
const stamps: Record<AuditResponse["tier"], string> = {
  CERTIFIED_NICE: "Certified Nice",
  MOSTLY_NICE: "Mostly Nice",
  ON_THIN_ICE: "On Thin Ice",
  PURE_COAL: "Pure Coal",
};

function Icon({ name }: { name: "key" | "github" | "star" | "sound" | "muted" | "arrow" | "gift" }) {
  if (name === "star") {
    return (
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 0 14.2 9.8 24 12 14.2 14.2 12 24 9.8 14.2 0 12 9.8 9.8Z" />
      </svg>
    );
  }
  if (name === "github") {
    return (
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 .8a11.2 11.2 0 0 0-3.54 21.82c.56.1.76-.24.76-.54v-2.1c-3.12.68-3.78-1.32-3.78-1.32-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 1.71 2.62 1.22 3.26.93.1-.73.39-1.22.71-1.5-2.49-.28-5.1-1.25-5.1-5.56 0-1.22.43-2.22 1.15-3-.12-.28-.5-1.42.11-2.97 0 0 .94-.3 3.08 1.15a10.7 10.7 0 0 1 5.6 0c2.14-1.45 3.08-1.15 3.08-1.15.61 1.55.23 2.69.11 2.97.72.78 1.15 1.78 1.15 3 0 4.32-2.62 5.27-5.12 5.55.4.35.76 1.03.76 2.07v3.1c0 .3.2.65.77.54A11.2 11.2 0 0 0 12 .8Z" />
      </svg>
    );
  }
  const paths = {
    key: "M10 14a5 5 0 1 0-2-4l-6 6v4h4l1.5-1.5V16H10l1-1",
    sound: "M4 9v6h4l5 4V5L8 9H4ZM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10",
    muted: "M4 9v6h4l5 4V5L8 9H4Zm12 1 4 4m0-4-4 4",
    arrow: "M4 12h15m-6-6 6 6-6 6",
    gift: "M4 11h16v10H4zM3 7h18v4H3zm9 0v14m0-14c-7.5 0-6-6-2.5-4C11 4 12 7 12 7Zm0 0c7.5 0 6-6 2.5-4C13 4 12 7 12 7Z",
  };
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

function ApiKeyDialog({ sessionKey, serverKey, onSave, onClose }: {
  sessionKey: string;
  serverKey: boolean;
  onSave: (value: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(sessionKey);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function save(event: FormEvent) {
    event.preventDefault();
    onSave(draft.trim());
    onClose();
  }

  return (
    <dialog ref={dialog} className="key-dialog" onClose={onClose} aria-labelledby="key-title">
      <button type="button" className="close-key" onClick={onClose} aria-label="Close API key settings">×</button>
      <span className="eyebrow">Voice &amp; writing</span>
      <h2 id="key-title">Santa’s API key</h2>
      <p>The audit works without a key. Add an OpenAI API key to enable personalized AI writing and Santa’s generated voice for this browser session.</p>
      <p className="key-mode"><span className={serverKey || sessionKey ? "status-dot active" : "status-dot"} />{sessionKey ? "Session key active" : serverKey ? "Server key active" : "Fallback mode"}</p>
      <form onSubmit={save}>
        <label htmlFor="session-key">OpenAI API key</label>
        <input id="session-key" type="password" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="sk-…" autoComplete="off" spellCheck={false} />
        <div className="dialog-actions">
          <button className="primary-button" type="submit" disabled={!draft.trim()}>Save for this session</button>
          <button className="quiet-button" type="button" disabled={!sessionKey && !draft} onClick={() => { setDraft(""); onSave(""); }}>Clear key</button>
        </div>
      </form>
    </dialog>
  );
}

function AuditCard({ audit, target, onReplay, onReset }: {
  audit: AuditResponse;
  target: string;
  onReplay: () => void;
  onReset: () => void;
}) {
  const hasEvidence = audit.stats.commitsAnalysed > 0;
  const nice = audit.tier === "CERTIFIED_NICE" || audit.tier === "MOSTLY_NICE";
  const label = target.includes("/") ? target : `@${target.replace(/^@/, "")}`;
  const source = audit.stats.dataSource === "github_live"
    ? "Live GitHub data"
    : ["chaos-elf", "kind-elf"].includes(audit.stats.username)
      ? "Demo data"
      : audit.stats.commitsAnalysed > 0 ? "Cached data" : "No commit data";
  return (
    <article className={`audit-card ${nice ? "nice-verdict" : "naughty-verdict"}`}>
      <div className="audit-identity">
        {audit.stats.avatarUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img width={44} height={44} src={audit.stats.avatarUrl} alt="" />
        ) : <span className="audit-avatar"><Icon name="github" /></span>}
        <div><strong>{label}</strong><span>{source}</span></div>
      </div>
      {hasEvidence && <span className="verdict-stamp">{stamps[audit.tier]}</span>}
      <h1>{hasEvidence ? audit.headline : "No verdict yet"}</h1>
      <p className="verdict-summary">{audit.verdictSummary}</p>
      {hasEvidence && (
        <>
          <div className="verdict-meter">
            <div className="meter-label"><span>Naughty</span><strong>{audit.score}<span> / 100</span></strong><span>Nice</span></div>
            <div className="meter-track" role="meter" aria-label="Niceness score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={audit.score}>
              <span style={{ left: `${audit.score}%` }} />
            </div>
          </div>
          <div className="gift-panel">
            <Icon name="gift" />
            <div><span className="eyebrow">{nice ? "Santa’s gift" : "Coal prescription"}</span><p>{audit.gift}</p></div>
          </div>
        </>
      )}
      <div className="result-actions">
        <button type="button" className="primary-button" onClick={onReset}>Audit another <Icon name="arrow" /></button>
        {hasEvidence && <button type="button" className="quiet-button" onClick={onReplay}>Replay the film</button>}
      </div>
    </article>
  );
}

function EvidenceLog({ rows, inFilm = false }: { rows: Row[]; inFilm?: boolean }) {
  return (
    <details className={`evidence-log ${inFilm ? "film-evidence" : ""}`}>
      <summary>Read the audit roll <span>{rows.length} entries</span></summary>
      <ul>
        {rows.map((row, index) => (
          <li key={`${row.repo}-${row.utc}-${index}`}>
            <span className="receipt-label">{row.kind === "pr" ? `PR ${row.ref ?? ""}` : "Commit"} · {row.repo}</span>
            <strong>{row.label}</strong>
            <time dateTime={row.utc}>{row.utc.replace("T", " ").replace(/\.\d+Z$|Z$/u, " UTC")}</time>
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function AuditExperience({ initialTarget }: { initialTarget?: string }) {
  const [input, setInput] = useState(initialTarget ?? "");
  const [apiKey, setApiKey] = useState<string>();
  const [serverKey, setServerKey] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [carolPlaying, setCarolPlaying] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const { target, result, sheet, beat, caption, error, submit, frame, advanceFrame, skip, replay, reset } =
    useAuditController({ initialTarget, apiKey, muted });
  const complete = beat === "result" && result;
  const hasEvidence = (result?.stats.commitsAnalysed ?? 0) > 0;
  const waiting = beat === "waiting";
  const film = beat !== "idle" && !waiting && !complete;
  const nice = result?.tier === "CERTIFIED_NICE" || result?.tier === "MOSTLY_NICE";

  useEffect(() => {
    try { setApiKey(sessionStorage.getItem(keyStorage) ?? undefined); } catch { /* Session storage may be unavailable. */ }
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((health) => setServerKey(health?.hasServerOpenAiKey === true))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setLoadingStep(0);
    if (!waiting) return;
    const interval = window.setInterval(() => setLoadingStep((step) => Math.min(step + 1, auditSteps.length - 1)), 850);
    return () => window.clearInterval(interval);
  }, [waiting]);

  useEffect(() => {
    if (complete) resultRef.current?.focus({ preventScroll: true });
  }, [complete]);

  function saveKey(value: string) {
    setApiKey(value || undefined);
    try {
      if (value) sessionStorage.setItem(keyStorage, value);
      else sessionStorage.removeItem(keyStorage);
    } catch { /* The in-memory key still works. */ }
  }

  function newAudit() {
    setInput("");
    setCarolPlaying(false);
    reset();
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  function toggleMuted() {
    setMuted((current) => !current);
  }

  return (
    <main className={`site-shell ${complete ? "has-result" : ""} ${film ? "film-playing" : ""}`}>
      <header className="site-header">
        <a className="wordmark" href="/" aria-label="North Pole Git Bureau home">
          <span className="wordmark-icon"><Icon name="star" /></span>
          <span>North Pole <strong>Git Bureau</strong></span>
        </a>
        <span className="header-event">CODEX SHIPMAS · LONDON</span>
        <button type="button" className="key-button" onClick={() => setKeyOpen(true)}>
          <Icon name="key" /><span>OpenAI key</span><span className={apiKey || serverKey ? "status-dot active" : "status-dot"} />
        </button>
      </header>

      <div className="experience">
        <section className={`content-panel ${film ? "film-contents" : ""}`} aria-label="GitHub audit">
          {complete ? (
            <div ref={resultRef} tabIndex={-1} className="result-focus">
              <AuditCard audit={result} target={target || result.stats.username} onReplay={() => { setCarolPlaying(false); replay(); }} onReset={newAudit} />
            </div>
          ) : waiting ? (
            <div className="audit-loading" role="status" aria-live="polite">
              <span className="eyebrow"><Icon name="star" /> The audit is underway</span>
              <h1>Checking the <em>list.</em></h1>
              <p>{target}</p>
              <ol className="checklist">
                {auditSteps.map((step, index) => (
                  <li className={index === loadingStep ? "current" : index < loadingStep ? "checked" : ""} key={step}>
                    <span aria-hidden="true">{index < loadingStep ? "✓" : ""}</span>{step}
                  </li>
                ))}
              </ol>
            </div>
          ) : film ? null : (
            <div className="search-hero">
              <p className="eyebrow hero-kicker"><span /> Santa’s live GitHub audit</p>
              <h1><span>Git Naughty</span><span>or <em>Nice?</em></span></h1>
              <p className="hero-description">Santa’s checking commit messages, late-night pushes and pull requests. Enter a public GitHub handle or repo for a verdict and a personal carol.</p>
              <form className="search-form" onSubmit={(event) => { event.preventDefault(); void submit(input); }}>
                <label htmlFor="audit-target">GitHub handle or repository</label>
                <div className="input-wrap">
                  <Icon name="github" />
                  <input ref={inputRef} id="audit-target" value={input} onChange={(event) => setInput(event.target.value)} placeholder="username or owner/repo" autoCapitalize="none" autoComplete="off" spellCheck={false} aria-describedby={error ? "search-error" : undefined} />
                </div>
                {error && <p className="search-error" id="search-error" role="alert">{error}</p>}
                <button type="submit" className="primary-button check-button">Check the List <Icon name="arrow" /></button>
              </form>
              <div className="presets">
                <span>Try</span>
                {presets.map((preset) => (
                  <button type="button" key={preset} onClick={() => { setInput(preset); void submit(preset); }}>
                    {preset === "chaos-elf" ? "chaos-elf · demo" : preset}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="workshop" aria-label="Santa’s workshop">
          <div className="stage-viewport">
            <SantaStage sheet={hasEvidence ? sheet : null} frame={frame} advanceFrame={advanceFrame} />
            {film && sheet && sheet.rows.length > 0 && <EvidenceLog rows={sheet.rows} inFilm />}
            {caption && <div className="stage-caption" role="status" aria-live="polite">{caption}</div>}
          </div>
          <div className="workshop-bar">
            <span><span className="workshop-star"><Icon name="star" /></span> Santa’s workshop</span>
            <div className="stage-actions">
              <button type="button" onClick={toggleMuted} aria-pressed={muted}><Icon name={muted ? "muted" : "sound"} /><span>{muted ? "Sound off" : "Sound on"}</span></button>
              {film && <button type="button" onClick={skip}>Skip film <Icon name="arrow" /></button>}
            </div>
          </div>
        </section>
      </div>

      {complete && hasEvidence && (
        <section className="result-details" aria-label="Audit details">
          <div className="result-receipts">
            <div className="section-heading"><span className="eyebrow">Evidence</span><h2>Santa’s receipts</h2></div>
            <ul className="receipts-list">
              {result.receipts.map((receipt, index) => (
                <li key={`${receipt.label}-${index}`} data-kind={receipt.kind}>
                  <span className="receipt-label">{receipt.label}</span><strong>{receipt.value}</strong><p>{receipt.roast}</p>
                </li>
              ))}
            </ul>
            {sheet && sheet.rows.length > 0 && <EvidenceLog rows={sheet.rows} />}
          </div>
          <div className="result-extras">
            <CarolPlayer carol={result.carol} apiKey={apiKey} muted={muted} onToggleMuted={toggleMuted} onPlayingChange={setCarolPlaying} />
            <ShareBar audit={result} target={target || result.stats.username} />
          </div>
        </section>
      )}
      {carolPlaying && (
        <div key={nice ? "confetti" : "coal"} className={`effects ${nice ? "confetti" : "coal"}`} aria-hidden="true">
          {Array.from({ length: 26 }, (_, index) => <i key={index} style={{ left: `${(index * 37 + 11) % 100}%`, animationDelay: `${(index % 11) * 0.21}s`, animationDuration: `${2.2 + (index % 6) * 0.25}s` }} />)}
        </div>
      )}
      <footer className="site-footer"><span><Icon name="star" /> North Pole Git Bureau</span><span>Powered by public GitHub activity</span></footer>
      {keyOpen && <ApiKeyDialog sessionKey={apiKey ?? ""} serverKey={serverKey} onSave={saveKey} onClose={() => setKeyOpen(false)} />}
    </main>
  );
}
