"use client";
import { useEffect, useRef, useState } from "react";
import { parseTarget } from "@/lib/target";
import { openAudioContext, requestSpeech, SantaVoice } from "@/lib/santaAudio";
import styles from "./SantaChat.module.css";
type Message = { role: "user" | "assistant"; content: string };
type Recognition = { start(): void; abort(): void; lang: string; onresult: ((e: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
export default function SantaChat({ apiKey, muted, onClose, onAudit, onTalking }: { apiKey?: string; muted: boolean; onClose: () => void; onAudit: (target: string) => void; onTalking?: (value: number) => void }) {
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", content: "Ho ho ho! Pull up a chair. What's on your mind? You can also share a GitHub handle or repository URL." }]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("");
  const [listening, setListening] = useState(false);
  const [mic, setMic] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const context = useRef<AudioContext | null>(null);
  const voice = useRef<SantaVoice | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const mutedRef = useRef(muted);
  const talkingRef = useRef(onTalking);
  useEffect(() => { talkingRef.current = onTalking; }, [onTalking]);
  useEffect(() => {
    dialog.current?.showModal();
    voice.current = new SantaVoice();
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    setMic(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    let frame = 0;
    const tick = () => { talkingRef.current?.(voice.current?.talking() ?? 0); frame = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(frame); request.current?.abort(); recognition.current?.abort(); voice.current?.stop(); talkingRef.current?.(0); void context.current?.close().catch(() => {}); };
  }, []);
  useEffect(() => { mutedRef.current = muted; if (muted) voice.current?.stop(); }, [muted]);
  useEffect(() => { scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" }); }, [messages]);
  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    recognition.current?.abort();
    voice.current?.stop();
    if (!context.current) context.current = openAudioContext();
    void context.current?.resume().catch(() => {});
    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next); setDraft(""); setBusy(true);
    const candidate = parseTarget(text) ?? parseTarget(text.match(/(?:https?:\/\/)?github\.com\/[^\s]+|@[a-z\d-]+(?:\/[a-z\d_.-]+)?/i)?.[0]);
    setTarget(candidate?.slug ?? null);
    const controller = new AbortController(); request.current?.abort(); request.current = controller;
    try {
      const response = await fetch("/api/chat", { method: "POST", mode: "same-origin", redirect: "error", headers: { "Content-Type": "application/json", ...(apiKey ? { "x-openai-api-key": apiKey } : {}) }, body: JSON.stringify({ messages: next.slice(-6).map(m => ({ ...m, content: m.content.slice(0, 500) })) }), signal: controller.signal });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (typeof data.reply !== "string") throw Error();
      setMessages([...next, { role: "assistant", content: data.reply }]); setMode(data.mode === "local" ? "Local Santa replies" : "AI Santa replies");
      if (!mutedRef.current) {
        const clip = context.current ? await requestSpeech(context.current, data.reply, apiKey, controller.signal) : null;
        if (!controller.signal.aborted && !mutedRef.current) voice.current?.play(data.reply, clip, context.current);
      }
    } catch { if (!controller.signal.aborted) setMessages([...next, { role: "assistant", content: "Ho ho ho, the North Pole line is a little snowy! Try again, or share a GitHub handle to check the list." }]); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  function listen() {
    if (listening) { recognition.current?.abort(); return; }
    voice.current?.stop();
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Constructor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Constructor) return;
    const instance = new Constructor(); recognition.current = instance; instance.lang = "en-US";
    instance.onresult = e => setDraft(e.results[0][0].transcript.slice(0, 500));
    instance.onend = () => setListening(false);
    instance.onerror = () => { setListening(false); setMode("Microphone unavailable. You can type instead."); };
    try { instance.start(); setListening(true); } catch { setListening(false); }
  }
  return <dialog data-santa-chat ref={dialog} className={styles.dialog} onCancel={onClose} aria-labelledby="santa-chat-title">
    <header><div><small>NORTH POLE · VOICE & TEXT</small><h2 id="santa-chat-title">A little chat with Santa</h2></div><button onClick={onClose} aria-label="Close Santa chat">×</button></header>
    <div ref={scroll} className={styles.messages} role="log" aria-live="polite">{messages.map((m, i) => <p key={i} className={m.role === "user" ? styles.user : styles.santa}><small>{m.role === "user" ? "YOU" : "SANTA"}</small>{m.content}</p>)}{busy && <p>Santa is thinking…</p>}</div>
    {target && <button className={styles.audit} onClick={() => onAudit(target)}>Check {target} on Santa’s list →</button>}
    <form onSubmit={e => { e.preventDefault(); void send(); }}><label className={styles.label} htmlFor="santa-message">Your message</label><div className={styles.compose}><input id="santa-message" autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={500} placeholder="Dear Santa…" />{mic && <button type="button" onClick={listen} disabled={busy} aria-pressed={listening}>{listening ? "Stop mic" : "Mic"}</button>}<button disabled={busy || !draft.trim()}>Send</button></div></form>
    <footer>{mode || "AI Santa character · spoken replies are AI-generated"}{muted ? " · Sound muted" : ""}{listening ? " · Listening — review your words before sending" : ""}</footer>
  </dialog>;
}
