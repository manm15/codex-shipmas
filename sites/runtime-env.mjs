// Sites bindings are stable for each deployed isolate. A public instance uses
// the configured runtime secret or a visitor session key for chat and audio.
export const process = { env: {} };

export function configureRuntime(env) {
  process.env = {
    GITHUB_TOKEN: env?.GITHUB_TOKEN,
    OPENAI_API_KEY: env?.OPENAI_API_KEY,
    OPENAI_CHAT_MODEL: env?.OPENAI_CHAT_MODEL,
    OPENAI_TTS_VOICE: env?.OPENAI_TTS_VOICE,
  };
}

// Sites may run with a compatibility date that predates fetch's cache option.
// These routes use a per-isolate GitHub cache and never cache OpenAI POSTs.
export async function fetch(input, init) {
  if (init?.cache !== "no-store") return globalThis.fetch(input, init);
  const { cache, ...options } = init;
  const headers = new Headers(options.headers);
  headers.set("Cache-Control", "no-cache");
  try {
    const response = await globalThis.fetch(input, { ...options, headers, cf: { cacheTtl: 0 } });
    if (!response.ok && typeof input === "string" && input.startsWith("https://api.github.com/") && response.status !== 404 && response.status !== 409) {
      console.warn("GitHub upstream returned", response.status);
    }
    return response;
  } catch (error) {
    console.warn("Sites upstream fetch failed", error?.name);
    throw error;
  }
}

// Some Sites runtimes lack AbortSignal.any or omit the request signal.
export const AbortSignal = {
  timeout(ms) {
    if (typeof globalThis.AbortSignal?.timeout === "function") return globalThis.AbortSignal.timeout(ms);
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), ms);
    return controller.signal;
  },
  any(values) {
    const signals = values.filter(signal => signal && typeof signal.addEventListener === "function");
    if (typeof globalThis.AbortSignal?.any === "function") return globalThis.AbortSignal.any(signals);
    const controller = new AbortController();
    const abort = (event) => {
      for (const signal of signals) signal.removeEventListener("abort", abort);
      controller.abort(event.target.reason);
    };
    const closed = signals.find(signal => signal.aborted);
    if (closed) controller.abort(closed.reason);
    else for (const signal of signals) signal.addEventListener("abort", abort, { once: true });
    return controller.signal;
  },
};
