type FilmEffect = "paper" | "stamp" | "sleigh";

export function openAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Context = window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  try {
    return Context ? new Context() : null;
  } catch {
    return null;
  }
}

export async function requestSpeech(
  context: AudioContext,
  text: string,
  apiKey: string | undefined,
  signal: AbortSignal,
  cue: "laugh" | "verdict" | "reading" | "carol" | "preview" = "reading",
): Promise<AudioBuffer | null> {
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      mode: "same-origin",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        "x-santa-cue": cue,
        ...(apiKey ? { "x-openai-api-key": apiKey } : {}),
      },
      body: JSON.stringify({ text }),
      signal,
    });

    if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) return null;
    const bytes = await response.arrayBuffer();
    if (signal.aborted || context.state === "closed") return null;
    return await context.decodeAudioData(bytes);
  } catch {
    return null;
  }
}

export class SantaVoice {
  private source: AudioBufferSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private samples: Uint8Array<ArrayBuffer> | null = null;
  private utterance: SpeechSynthesisUtterance | null = null;
  private browserSpeechStarted: number | null = null;

  constructor(private readonly onSpeakingChange?: (speaking: boolean) => void) {}

  play(text: string, buffer: AudioBuffer | null, context: AudioContext | null, output?: AudioNode) {
    this.stop();
    if (buffer && context?.state === "running") {
      const source = context.createBufferSource();
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      source.buffer = buffer;
      source.connect(analyser);
      analyser.connect(output ?? context.destination);

      this.source = source;
      this.analyser = analyser;
      this.samples = new Uint8Array(analyser.fftSize);
      source.onended = () => {
        if (source === this.source) this.stop();
      };
      this.onSpeakingChange?.(true);
      source.start();
      return;
    }

    if (typeof window === "undefined" || !window.speechSynthesis ||
        typeof SpeechSynthesisUtterance === "undefined") return;

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(({ name, lang }) =>
      /^en/i.test(lang) && /\b(daniel|david|george|james|alex|fred|guy)\b/i.test(name));
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? "en-GB";
    utterance.pitch = 0.93;
    utterance.rate = 0.94;
    utterance.onstart = () => {
      if (utterance !== this.utterance) return;
      this.browserSpeechStarted = performance.now();
      this.onSpeakingChange?.(true);
    };
    const finish = () => {
      if (utterance !== this.utterance) return;
      this.utterance = null;
      this.browserSpeechStarted = null;
      this.onSpeakingChange?.(false);
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    this.utterance = utterance;
    window.speechSynthesis.speak(utterance);
  }

  talking() {
    if (this.analyser && this.samples) {
      this.analyser.getByteTimeDomainData(this.samples);
      const power = this.samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0);
      return Math.min(1, 4 * Math.sqrt(power / this.samples.length));
    }

    if (this.browserSpeechStarted === null) return 0;
    const elapsed = (performance.now() - this.browserSpeechStarted) / 1000;
    return Math.max(0, 0.38 + 0.34 * Math.sin(elapsed * 28) + 0.17 * Math.sin(elapsed * 47));
  }

  stop() {
    if (this.source) {
      this.source.onended = null;
      this.source.stop();
      this.source.disconnect();
      this.source = null;
    }

    this.analyser?.disconnect();
    this.analyser = null;
    this.samples = null;

    if (this.utterance) {
      this.utterance = null;
      window.speechSynthesis.cancel();
    }

    this.browserSpeechStarted = null;
    this.onSpeakingChange?.(false);
  }
}

export function ringBell(
  context: AudioContext,
  output: AudioNode,
  start: number,
  frequency: number,
  duration: number,
  volume: number,
) {
  const overtones = [
    { ratio: 1, gain: 1, decay: 1 },
    { ratio: 2.4, gain: 0.33, decay: 0.58 },
    { ratio: 3.75, gain: 0.15, decay: 0.34 },
  ];

  return overtones.map(({ ratio, gain, decay }) => {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const end = start + duration * decay;
    oscillator.frequency.value = frequency * ratio;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume * gain, start + 0.009);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(output);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end);
    return oscillator;
  });
}

export class SantaAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectSession: GainNode | null = null;
  private muted = false;
  private voice = new SantaVoice((speaking) => {
    if (this.context && this.effects) {
      this.effects.gain.setTargetAtTime(speaking ? 0.24 : 1, this.context.currentTime, 0.03);
    }
  });
  private request: AbortController | null = null;
  private readingRequest: AbortController | null = null;
  private readingTimer: number | null = null;
  private laughClip: AudioBuffer | null = null;
  private verdictClip: AudioBuffer | null = null;
  private verdictText = "";
  private laughTimers: number[] = [];

  unlock() {
    if (typeof window !== "undefined") window.speechSynthesis?.resume();
    if (!this.context) {
      const context = openAudioContext();
      if (!context) return;
      this.context = context;
      this.master = context.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(context.destination);
      this.effects = context.createGain();
      this.effects.connect(this.master);
    }
    if (this.context.state === "suspended") void this.context.resume().catch(() => {});
  }

  prepareFilm(verdictText: string, apiKey?: string, readingText?: string) {
    this.stop();
    this.verdictText = verdictText;
    if (!this.muted && readingText) this.readEvidence(readingText, apiKey);
    if (!this.context || this.muted) return;

    const request = new AbortController();
    this.request = request;
    void requestSpeech(this.context, "Ho, ho, ho!", apiKey, request.signal, "laugh").then((clip) => {
      if (!request.signal.aborted) this.laughClip = clip;
    });
    void requestSpeech(this.context, verdictText, apiKey, request.signal, "verdict").then((clip) => {
      if (!request.signal.aborted) this.verdictClip = clip;
    });
  }

  private readEvidence(text: string, apiKey?: string) {
    const context = this.context;
    if (!context) {
      this.voice.play(text, null, null);
      return;
    }

    const request = new AbortController();
    this.readingRequest = request;
    const speak = (clip: AudioBuffer | null) => {
      if (this.readingRequest !== request) return;
      this.cancelReadingRequest();
      this.voice.play(text, clip, context, this.master ?? undefined);
    };
    // Leave most of the reading beat available to speak the subject.
    this.readingTimer = window.setTimeout(() => speak(null), 2600);
    void requestSpeech(context, text, apiKey, request.signal).then(speak);
  }

  private cancelReadingRequest() {
    this.readingRequest?.abort();
    this.readingRequest = null;
    if (this.readingTimer !== null) {
      window.clearTimeout(this.readingTimer);
      this.readingTimer = null;
    }
  }

  laugh() {
    this.cancelReadingRequest();
    if (this.muted) return;
    if (this.laughClip) {
      this.voice.play("Ho, ho, ho!", this.laughClip, this.context, this.master ?? undefined);
      return;
    }
    const pulse = () => {
      if (!this.muted) {
        this.voice.play("Ho!", this.laughClip, this.context, this.master ?? undefined);
      }
    };

    this.clearLaugh();
    pulse();
    this.laughTimers = [510, 1020].map((delay) => window.setTimeout(pulse, delay));
  }

  verdict() {
    this.cancelReadingRequest();
    this.clearLaugh();
    if (!this.muted && this.verdictText) {
      this.voice.play(this.verdictText, this.verdictClip, this.context, this.master ?? undefined);
    }
  }

  effect(name: FilmEffect) {
    const context = this.context;
    if (this.muted || !context || context.state !== "running" || !this.effects) return;
    if (!this.effectSession) {
      this.effectSession = context.createGain();
      this.effectSession.connect(this.effects);
    }
    const output = this.effectSession;
    const start = context.currentTime + 0.01;

    if (name === "sleigh") {
      [0, 0.08, 0.2, 0.42, 0.49, 0.67, 0.94, 1.02, 1.24].forEach((delay, index) =>
        ringBell(context, output, start + delay, 1070 + (index % 3) * 230, 0.17, 0.038));
      return;
    }

    const paper = name === "paper";
    const duration = paper ? 0.75 : 0.22;
    const frames = Math.ceil(context.sampleRate * duration);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frames; index++) {
      const t = index / frames;
      const texture = paper ? 0.3 + 0.7 * Math.sin(t * Math.PI * 7) ** 2 : 1;
      data[index] = (Math.random() * 2 - 1) * texture * (1 - t) ** 2;
    }

    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    noise.buffer = buffer;
    filter.type = paper ? "bandpass" : "lowpass";
    filter.frequency.value = paper ? 1300 : 150;
    gain.gain.value = paper ? 0.105 : 0.35;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(output);
    noise.start(start);
    if (!paper) ringBell(context, output, start, 74, 0.17, 0.16);
  }

  talking() {
    return this.muted ? 0 : this.voice.talking();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.02);
    }
    if (muted) {
      this.cancelReadingRequest();
      this.voice.stop();
      this.clearLaugh();
    }
  }

  private clearLaugh() {
    this.laughTimers.forEach((timer) => window.clearTimeout(timer));
    this.laughTimers = [];
  }

  stop() {
    this.cancelReadingRequest();
    this.request?.abort();
    this.request = null;
    this.laughClip = null;
    this.verdictClip = null;
    this.verdictText = "";
    this.clearLaugh();
    this.voice.stop();
    this.effectSession?.disconnect();
    this.effectSession = null;
  }

  dispose() {
    this.stop();
    if (this.context && this.context.state !== "closed") {
      void this.context.close().catch(() => {});
    }
    this.context = null;
    this.master = null;
    this.effects = null;
  }
}
