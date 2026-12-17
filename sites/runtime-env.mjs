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
