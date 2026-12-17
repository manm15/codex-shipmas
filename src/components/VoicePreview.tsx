"use client";

import { useEffect, useRef, useState } from "react";

const line = "Ho, ho, ho! Now, let’s see who made the nice list.";
const shippedPreview = process.env.NEXT_PUBLIC_SHIPMAS_SITES_BROWSER === "1";

export default function VoicePreview({ apiKey, enabled }: { apiKey: string; enabled: boolean }) {
  const [status, setStatus] = useState("");
  const [showPlayer, setShowPlayer] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const active = useRef<AbortController | null>(null);
  const temporary = useRef("");
  const direct = shippedPreview && !apiKey;

  useEffect(() => {
    const player = audio.current;
    setStatus("");
    setShowPlayer(false);
    setPlaying(false);
    setLoading(false);
    return () => {
      active.current?.abort();
      active.current = null;
      player?.pause();
      if (player) {
        player.removeAttribute("src");
        player.load();
      }
      if (temporary.current) URL.revokeObjectURL(temporary.current);
      temporary.current = "";
    };
  }, [apiKey]);

  async function preview() {
    const player = audio.current;
    if (!player) return;
    if (active.current) {
      active.current.abort();
      active.current = null;
      setLoading(false);
      setStatus("");
      return;
    }
    if (playing) {
      player.pause();
      return;
    }
    setShowPlayer(true);
    player.muted = false;
    player.volume = 1;
    if (direct || temporary.current) {
      player.src = direct ? "/api/voice-preview" : temporary.current;
      setStatus("Starting Santa’s voice…");
      // Native playback must begin within the button gesture.
      try { await player.play(); }
      catch { setStatus("Press Play in the audio controls to hear Santa."); }
      return;
    }

    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setStatus("Preparing Santa’s voice…");
    try {
      const response = await fetch("/api/tts", {
        method: "POST", mode: "same-origin", redirect: "error",
        headers: {
          "Content-Type": "application/json",
          "x-santa-cue": "preview",
          ...(apiKey ? { "x-openai-api-key": apiKey } : {}),
        },
        body: JSON.stringify({ text: line }),
        signal: controller.signal,
      });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/"))
        throw Error("No audio received");
      const clip = await response.blob();
      if (controller.signal.aborted) return;
      temporary.current = URL.createObjectURL(clip);
      player.src = temporary.current;
      try { await player.play(); }
      catch { setStatus("Santa’s voice is ready. Press Play in the audio controls."); }
    } catch {
      if (!controller.signal.aborted) setStatus("Couldn’t load the audio preview. Try again.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button className="quiet-button" type="button" disabled={!enabled && !direct} onClick={() => void preview()}>
        {loading ? "Cancel preview" : playing ? "Pause preview" : "Preview Santa’s voice"}
      </button>
      <audio ref={audio} controls preload="none" aria-label="Santa voice audio player" hidden={!showPlayer}
        style={{ maxWidth: "100%", marginTop: 8 }}
        onPlaying={() => { setPlaying(true); setStatus("Playing Santa’s voice."); }}
        onPause={() => { setPlaying(false); setStatus(current => current === "Playing Santa’s voice." ? "Preview paused." : current); }}
        onEnded={() => { setPlaying(false); setStatus("Preview finished."); }}
        onError={() => { setPlaying(false); setStatus("Playback failed. Check your browser’s audio output."); }}
      />
      <p role="status" style={{ fontSize: 14 }}>{status}</p>
    </div>
  );
}
