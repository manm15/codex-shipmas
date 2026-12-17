"use client";

import { useEffect, useId, useRef, useState } from "react";

import { JINGLE_LINE_SECONDS, playJingle } from "@/lib/jingleSynth";
import { openAudioContext, requestSpeech, SantaVoice } from "@/lib/santaAudio";
import type { AuditResponse } from "@/lib/types";

import styles from "./CarolPlayer.module.css";

interface CarolPlayerProps {
  carol: AuditResponse["carol"];
  apiKey?: string;
  muted: boolean;
  onToggleMuted: () => void;
  onPlayingChange?: (playing: boolean) => void;
}

interface Playback {
  request: AbortController;
  timers: number[];
  music: GainNode | null;
  stopJingle: (() => void) | null;
  voice: SantaVoice;
}

function stopPlayback(run: Playback) {
  run.request.abort();
  run.timers.forEach((timer) => window.clearTimeout(timer));
  run.voice.stop();
  run.stopJingle?.();
  run.music?.disconnect();
}

export default function CarolPlayer({
  carol,
  apiKey,
  muted,
  onToggleMuted,
  onPlayingChange,
}: CarolPlayerProps) {
  const id = useId();
  const [playing, setPlaying] = useState(false);
  const [activeLine, setActiveLine] = useState(-1);
  const context = useRef<AudioContext | null>(null);
  const playback = useRef<Playback | null>(null);
  const mutedRef = useRef(muted);
  const onPlayingChangeRef = useRef(onPlayingChange);

  useEffect(() => {
    onPlayingChangeRef.current = onPlayingChange;
  }, [onPlayingChange]);

  useEffect(() => {
    mutedRef.current = muted;
    const run = playback.current;
    if (!run) return;
    if (muted) run.voice.stop();
    if (context.current && run.music) {
      run.music.gain.setTargetAtTime(muted ? 0 : 1, context.current.currentTime, 0.03);
    }
  }, [muted]);

  useEffect(() => {
    const handlePageHide = () => {
      if (!playback.current) return;
      stopPlayback(playback.current);
      playback.current = null;
      setActiveLine(-1);
      setPlaying(false);
      onPlayingChangeRef.current?.(false);
    };

    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      if (playback.current) {
        stopPlayback(playback.current);
        playback.current = null;
        onPlayingChangeRef.current?.(false);
      }
      if (context.current && context.current.state !== "closed") {
        void context.current.close().catch(() => {});
      }
      context.current = null;
    };
  }, []);

  function stop() {
    if (playback.current) stopPlayback(playback.current);
    playback.current = null;
    setActiveLine(-1);
    setPlaying(false);
    onPlayingChangeRef.current?.(false);
  }

  async function play() {
    if (playback.current || carol.lines.length === 0) return;
    context.current ??= openAudioContext();
    const audio = context.current;
    if (audio?.state === "suspended") void audio.resume().catch(() => {});
    window.speechSynthesis?.resume();

    const music = audio?.createGain() ?? null;
    const run: Playback = {
      request: new AbortController(),
      timers: [],
      music,
      stopJingle: null,
      voice: new SantaVoice((speaking) => {
        if (audio && music && !run.request.signal.aborted) {
          music.gain.setTargetAtTime(
            mutedRef.current ? 0 : speaking ? 0.29 : 1,
            audio.currentTime,
            0.03,
          );
        }
      }),
    };
    playback.current = run;
    setPlaying(true);
    onPlayingChangeRef.current?.(true);

    const lyrics = carol.lines.slice(0, 4);
    const buffers: (AudioBuffer | null)[] = lyrics.map(() => null);
    if (audio && music) {
      music.gain.value = mutedRef.current ? 0 : 1;
      music.connect(audio.destination);
      if (!mutedRef.current) {
        const pending = lyrics.map(async (line, index) => {
          const clip = await requestSpeech(audio, line, apiKey, run.request.signal, "carol");
          if (!run.request.signal.aborted) buffers[index] = clip;
        });
        await Promise.race([Promise.all(pending), new Promise<void>(resolve => {
          const timer = window.setTimeout(resolve, 4000);
          run.timers.push(timer);
          run.request.signal.addEventListener("abort", () => resolve(), { once: true });
        })]);
        if (playback.current !== run) return;
      }
      run.stopJingle = playJingle(audio, music, 0.12);
    }

    const prelude = 120;
    const lineLength = JINGLE_LINE_SECONDS * 1000;

    lyrics.forEach((line, index) => {
      run.timers.push(window.setTimeout(() => {
        if (playback.current !== run) return;
        setActiveLine(index);
        if (!mutedRef.current) run.voice.play(line, buffers[index], audio);
      }, prelude + lineLength * index));
    });

    run.timers.push(window.setTimeout(() => {
      if (playback.current === run) stop();
    }, prelude + lineLength * lyrics.length));
  }

  return (
    <section className={styles.player} aria-labelledby={id}>
      <div className={styles.heading}>
        <span className={styles.tune} aria-hidden="true">♫</span>
        <div>
          <span className={styles.eyebrow}>Santa’s Carol · AI voice</span>
          <h3 id={id}>{carol.title}</h3>
        </div>
      </div>
      <ol className={styles.lyrics} aria-label="Carol lyrics">
        {carol.lines.map((line, index) => (
          <li key={index} aria-current={activeLine === index ? "true" : undefined}>
            {line}
          </li>
        ))}
      </ol>
      <div className={styles.actions}>
        <button type="button" className={styles.play} onClick={playing ? stop : play}>
          {playing ? "Stop carol" : "Play Santa’s Carol"}
        </button>
        <button
          type="button"
          className={styles.mute}
          onClick={onToggleMuted}
        >
          {muted ? "Unmute sound" : "Mute sound"}
        </button>
      </div>
    </section>
  );
}
