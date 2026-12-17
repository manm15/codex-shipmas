"use client";

import { useEffect, useRef, useState } from "react";
import { openAudioContext, requestSpeech } from "@/lib/santaAudio";

export default function VoicePreview({
  apiKey,
  enabled,
}: {
  apiKey: string;
  enabled: boolean;
}) {
  const [status, setStatus] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    setStatus("");
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [apiKey]);

  async function preview() {
    if (active.current) {
      active.current.abort();
      active.current = null;
      setStatus("");
      return;
    }
    const ctx = openAudioContext();
    if (!ctx) {
      setStatus("Audio is unavailable on this device.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    signal.addEventListener(
      "abort",
      () => {
        void ctx.close().catch(() => {});
      },
      { once: true },
    );
    const finish = (message: string) => {
      if (signal.aborted) return;
      active.current = null;
      controller.abort();
      setStatus(message);
    };
    setStatus("Preparing Santa’s voice…");
    try {
      await ctx.resume();
      if (signal.aborted) return;
      const clip = await requestSpeech(
        ctx,
        "Ho, ho, ho! Now, let’s see who made the nice list.",
        apiKey,
        signal,
        "preview",
      );
      if (signal.aborted) return;
      if (!clip) {
        finish(
          "No OpenAI audio received. Check the key, API credit and connection.",
        );
        return;
      }
      const source = ctx.createBufferSource();
      source.buffer = clip;
      source.connect(ctx.destination);
      source.onended = () =>
        finish("OpenAI voice verified. Save to use it for this session.");
      source.start();
      setStatus("Playing OpenAI audio…");
    } catch {
      finish("Unable to play the preview.");
    }
  }
  return (
    <div style={{ marginTop: 12 }}>
      <button
        className="quiet-button"
        type="button"
        disabled={!enabled}
        onClick={preview}
      >
        {active.current ? "Stop preview" : "Preview Santa’s voice"}
      </button>
      <p role="status" style={{ fontSize: 14 }}>
        {status}
      </p>
    </div>
  );
}
