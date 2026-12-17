// Sites bindings are stable for each deployed isolate. A public instance uses
// the visitor's session key via request headers for chat and audio.
export const process = { env: {} };

export function configureRuntime(env) {
  process.env = {
    GITHUB_TOKEN: env?.GITHUB_TOKEN,
    OPENAI_CHAT_MODEL: env?.OPENAI_CHAT_MODEL,
    OPENAI_TTS_VOICE: env?.OPENAI_TTS_VOICE,
  };
}
