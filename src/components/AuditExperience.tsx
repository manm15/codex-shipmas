"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Row } from "@/lib/santaFallback";
import type { AuditResponse } from "@/lib/types";
import SantaChat from "./SantaChat";
import XShare from "./XShare";
import ReadmeBadge from "./ReadmeBadge";
import CollectibleActions, { type CollectedGift } from "./CollectibleActions";
import VoicePreview from "./VoicePreview";
import CarolPlayer from "./CarolPlayer";
import SantaStage from "./SantaStage";
import ShareBar from "./ShareBar";
import { parseTarget } from "@/lib/target";
import { useAuditController } from "./auditController";

const keyStorage = "shipmas.openai-key";
const presets = ["torvalds", "openai", "chaos-elf"];
const auditSteps = [
  "Delivering your letter…",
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
      <p>Preview Santa’s AI voice before saving. Preview, narration and writing use your OpenAI API balance. Saving keeps your key in this browser tab for the session.</p>
      <p className="key-mode"><span className={serverKey || sessionKey ? "status-dot active" : "status-dot"} />{sessionKey ? "Session key active" : serverKey ? "Server key active" : "Fallback mode"}</p>
      <form onSubmit={save}>
        <label htmlFor="session-key">OpenAI API key</label>
        <input id="session-key" type="password" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="sk-…" autoComplete="off" spellCheck={false} />
        <VoicePreview apiKey={draft.trim()} enabled={!!draft.trim() || serverKey} />
        <div className="dialog-actions">
          <button className="primary-button" type="submit" disabled={!draft.trim()}>Save for this session</button>
          <button className="quiet-button" type="button" disabled={!sessionKey && !draft} onClick={() => { setDraft(""); onSave(""); }}>Clear key</button>
        </div>
      </form>
    </dialog>
  );
}

type Keepsake = "evidence" | "carol" | "share";
const keepsakes = { evidence: "Audit book", carol: "Carol bell", share: "Certificate" } satisfies Record<Keepsake, string>;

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
      {hasEvidence && <p className="verdict-score"><strong>{audit.score}</strong> / 100</p>}
      <div className="result-actions">
        <button type="button" className="primary-button" onClick={onReset}>Audit another <Icon name="arrow" /></button>
        {hasEvidence && <button type="button" className="quiet-button" onClick={onReplay}>Replay the film</button>}
      </div>
    </article>
  );
}

function EvidenceLog({ rows }: { rows: Row[] }) {
  return (
    <section className="evidence-log" aria-labelledby="roll-title">
      <h3 id="roll-title">Audit data <span>{rows.length} entries</span></h3>
      <p>Scroll the entries to unroll Santa’s copy.</p>
      <ol className="audit-feed" tabIndex={0} aria-label="Scroll through audit data" data-audit-feed>
        {rows.map((row, index) => (
          <li key={`${row.repo}-${row.utc}-${index}`}>
            <span className="receipt-label">{row.kind === "pr" ? `PR ${row.ref ?? ""}` : "Commit"} · {row.repo}</span>
            <strong>{row.label}</strong>
            <time dateTime={row.utc}>{row.utc.replace("T", " ").replace(/\.\d+Z$|Z$/u, " UTC")}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}

function KeepsakeDialog({ item, onClose, children }: {
  item: Keepsake | "collection";
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className={`keepsake-dialog ${item === "evidence" ? "audit-scroll-dialog" : ""}`} onClose={onClose} aria-label={item === "collection" ? "Your collection" : keepsakes[item]}>
      <button className="close-key" type="button" onClick={onClose} aria-label="Close keepsake">×</button>
      {children}
    </dialog>
  );
}

export default function AuditExperience({ initialTarget }: { initialTarget?: string }) {
  const [input, setInput] = useState(initialTarget ?? "");
  const [apiKey, setApiKey] = useState<string>();
  const [serverKey, setServerKey] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [gift, setGift] = useState<CollectedGift | null>(null);
  const [collection, setCollection] = useState<string[]>([]);
  const [shelf, setShelf] = useState<CollectedGift[] | null>(null);
  const shelfButton = useRef<HTMLButtonElement>(null);
  async function openShelf() {
    const { collectibles } = await import("@/northPole/collectible");
    setShelf(collectibles.filter(item => collection.includes(item.id)));
  }
  const giftPending = useRef(false);
  const chatTalking = useRef(0);
  const [keepsake, setKeepsake] = useState<Keepsake | null>(null);
  const activeKeepsake = useRef<HTMLButtonElement | null>(null);
  function closeKeepsake() {
    setKeepsake(null);
    setCarolPlaying(false);
    window.requestAnimationFrame(() => activeKeepsake.current?.focus());
  }
  const [muted, setMuted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [carolPlaying, setCarolPlaying] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const { target, result, sheet, beat, caption, error, submit, frame, advanceFrame, skip, replay, reset, unlockSound } =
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

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("shipmas.collection") || "[]");
      if (Array.isArray(saved)) setCollection(saved.filter((id): id is string => typeof id === "string").slice(0, 16));
    } catch { /* The collection can still be used this session. */ }
  }, []);

  async function unwrap() {
    if (!complete || !nice || gift || giftPending.current) return;
    giftPending.current = true;
    try {
      const { collectibles } = await import("@/northPole/collectible");
      const newItems = collectibles.filter(item => !collection.includes(item.id));
      const options = newItems.length > 0 ? newItems : collectibles;
      const chosen = options[Math.floor(Math.random() * options.length)];
      if (!chosen) return;
      setGift(chosen);
      const updated = [...new Set([...collection, chosen.id])];
      setCollection(updated);
      try { localStorage.setItem("shipmas.collection", JSON.stringify(updated)); } catch { /* Still available this session. */ }
    } finally { giftPending.current = false; }
  }

  function closeChat() {
    setChatOpen(false);
    chatTalking.current = 0;
  }

  function saveKey(value: string) {
    setApiKey(value || undefined);
    try {
      if (value) sessionStorage.setItem(keyStorage, value);
      else sessionStorage.removeItem(keyStorage);
    } catch { /* The in-memory key still works. */ }
  }

  function newAudit() {
    setInput("");
    setGift(null);
    setKeepsake(null);
    setCarolPlaying(false);
    reset();
    window.scrollTo(0,0);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  useEffect(() => {
    function paste(event: ClipboardEvent) {
      if (keyOpen || chatOpen || shelf || beat !== "idle" || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const value = event.clipboardData?.getData("text").trim();
      if (value && parseTarget(value)) {
        event.preventDefault();
        setInput(value);
        auditWithSound(value);
      }
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [keyOpen, chatOpen, shelf, beat, submit]);

  function toggleMuted() {
    if (!soundEnabled || muted) {
      unlockSound();
      if (initialTarget && !soundEnabled && result?.stats.commitsAnalysed) replay();
      setSoundEnabled(true);
      setMuted(false);
      return;
    }
    setMuted(true);
  }

  function auditWithSound(value: string) {
    setSoundEnabled(true);
    void submit(value);
  }

  return (
    <main className={`site-shell ${complete ? "has-result" : ""} ${film ? "film-playing" : ""}`}>
      <SantaStage sheet={hasEvidence ? sheet : null} frame={frame} advanceFrame={now => {
        advanceFrame(now);
        if (chatOpen) frame.current.talking = chatTalking.current;
      }} />
      <header className="pole-header">
        <a className="pole-home" href="/"><Icon name="star" /> North Pole Post</a>
        <div className="pole-tools">
          {!film && !waiting && collection.length > 0 && <button ref={shelfButton} type="button" className="talk-santa" onClick={() => void openShelf()}>Collection</button>}
          {!film && !waiting && <button type="button" className="talk-santa" onClick={() => setChatOpen(true)}>Talk to Santa</button>}
          <button type="button" className={!soundEnabled ? "talk-santa" : undefined}
            onClick={toggleMuted} aria-pressed={soundEnabled && !muted}
            aria-label={!soundEnabled || muted ? "Enable sound" : "Mute sound"}>
            <Icon name={muted ? "muted" : "sound"} />{!soundEnabled && <span>Enable sound</span>}
          </button>
          <button type="button" className="pole-key" aria-label="OpenAI key" onClick={() => setKeyOpen(true)}>
            <Icon name="key" />{(apiKey || serverKey) && <span className="status-dot active" />}
          </button>
        </div>
      </header>
      {complete ? (
        <div ref={resultRef} tabIndex={-1} className="result-focus">
          <AuditCard audit={result} target={target || result.stats.username} onReplay={() => { setGift(null); setCarolPlaying(false); setSoundEnabled(true); replay(); window.scrollTo(0,0); }} onReset={newAudit} />
          {hasEvidence && <XShare target={target || result.stats.username} />}

        </div>
      ) : waiting || film ? (
        <section className="cinema" aria-label="Santa’s workshop">
          <p role="status" aria-live="polite">{waiting ? auditSteps[loadingStep] : caption}</p>
          {film && <button type="button" onClick={skip}>Skip film <Icon name="arrow" /></button>}
          {beat === "nice" && <small className="steer-hint">Steer with ← → or drag</small>}
        </section>
      ) : (
        <section className="mail" aria-label="GitHub audit">
          <h1>Git Naughty or Nice?</h1>
          <button className="wave-santa" type="button" onClick={() => window.dispatchEvent(new Event("shipmas:wave"))}>Wave to Santa <span aria-hidden="true">✦</span></button>
          <form className="search-form" onSubmit={event => { event.preventDefault(); auditWithSound(input); }}>
            <label htmlFor="audit-target" className="sr-only">GitHub handle or repository</label>
            <Icon name="github" />
            <input id="audit-target" ref={inputRef} value={input} onChange={event => setInput(event.target.value)}
              onPaste={event => {
                const value = event.clipboardData.getData("text").trim();
                if (parseTarget(value)) {
                  event.preventDefault();
                  setInput(value);
                  auditWithSound(value);
                }
              }} placeholder="Paste a GitHub username or repo" autoCapitalize="none" autoComplete="off" spellCheck={false} />
            <button type="submit" className="check-button" aria-label="Check the List"><span>Check the List</span><Icon name="arrow" /></button>
          </form>
          {error && <p className="mail-error" role="alert">{error}</p>}
          <div className="examples">
            <span>Try</span>
            {presets.map(preset => (
              <button type="button" key={preset} onClick={() => { setInput(preset); auditWithSound(preset); }}>
                {preset === "chaos-elf" ? "chaos-elf · demo" : preset}
              </button>
            ))}
          </div>
        </section>
      )}
      {beat === "idle" && <p className="walk-hint">W A S D or arrows to walk</p>}
      {complete && nice && (!gift ? (
        <button type="button" className="unwrap-gift" data-open-present onClick={() => void unwrap()}>
          <Icon name="gift" /> Unwrap present
        </button>
      ) : (
        <aside className="gift-reveal" data-gift={gift.id} aria-live="polite">
          <span className="gift-kicker">Collection · {collection.length} unlocked</span>
          <h2>{gift.name}</h2>
          <p>{gift.description}</p>
          <small>Fictional collectible · No subscription or credit value</small>
          <div className="gift-actions">
            <CollectibleActions key={gift.id} gift={gift} />
            <button type="button" className="quiet-button" onClick={() => setKeepsake("share")}>Get README badge</button>
          </div>
        </aside>
      ))}
      {complete && hasEvidence && (
        <nav className="keepsakes" aria-label="Explore your verdict">
          {(Object.keys(keepsakes) as Keepsake[]).map(item => (
            <button type="button" data-keep={item} key={item} onClick={event => {
              activeKeepsake.current = event.currentTarget;
              setKeepsake(item);
            }}><span>{keepsakes[item]}</span></button>
          ))}
        </nav>
      )}
      {complete && hasEvidence && keepsake && (
        <KeepsakeDialog item={keepsake} onClose={closeKeepsake}>
          {keepsake === "evidence" && (
            <>
              <div className="section-heading"><span className="eyebrow">{target}</span><h2>Santa’s audit book</h2></div>
              <p className="book-gift"><strong>{nice ? "Santa’s gift" : "Coal prescription"}</strong> · {result.gift}</p>
              {sheet && sheet.rows.length > 0 && <EvidenceLog rows={sheet.rows} />}
              <details className="audit-score-notes">
                <summary>How Santa scored it</summary>
              <ul className="receipts-list">
                {result.receipts.map(receipt => (
                  <li key={receipt.label} data-kind={receipt.kind}>
                    <span className="receipt-label">{receipt.label}</span><strong>{receipt.value}</strong><p>{receipt.roast}</p>
                  </li>
                ))}
              </ul>
              </details>
            </>
          )}
          {keepsake === "carol" && (
            <CarolPlayer carol={result.carol} apiKey={apiKey} muted={muted}
              onToggleMuted={toggleMuted} onPlayingChange={setCarolPlaying} />
          )}
          {keepsake === "share" && (
            <>
              <div className="section-heading"><h2>North Pole Certificate</h2></div>
              <ReadmeBadge target={target || result.stats.username} collectible={gift?.id} />
              <ShareBar audit={result} target={target || result.stats.username} />
            </>
          )}
        </KeepsakeDialog>
      )}
      {carolPlaying && (
        <div key={nice ? "confetti" : "coal"} className={`effects ${nice ? "confetti" : "coal"}`} aria-hidden="true">
          {Array.from({ length: 26 }, (_, index) => <i key={index} style={{ left: `${(index * 37 + 11) % 100}%`, animationDelay: `${(index % 11) * 0.21}s`, animationDuration: `${2.2 + (index % 6) * 0.25}s` }} />)}
        </div>
      )}
      {shelf && <KeepsakeDialog item="collection" onClose={() => {
        setShelf(null);
        window.requestAnimationFrame(() => shelfButton.current?.focus());
      }}>
        <div className="section-heading"><h2>Your collection</h2></div>
        <ul className="shelf">
          {shelf.map(item => <li key={item.id}>
            <h3>{item.name}</h3><p>{item.description}</p>
            <CollectibleActions gift={item} />
          </li>)}
        </ul>
        <small>Fictional collectibles with no credit or redemption value.</small>
      </KeepsakeDialog>}
      {chatOpen && <SantaChat apiKey={apiKey} muted={muted} onClose={closeChat}
        onTalking={value => { chatTalking.current = value; }}
        onAudit={value => { closeChat(); setGift(null); setInput(value); auditWithSound(value); }} />}
      {keyOpen && <ApiKeyDialog sessionKey={apiKey ?? ""} serverKey={serverKey} onSave={saveKey} onClose={() => setKeyOpen(false)} />}
    </main>
  );
}
