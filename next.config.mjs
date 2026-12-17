/** @type {import("next").NextConfig} */

const previewHost = process.env.CODEX_PREVIEW_HOST;
const config = {
  outputFileTracingRoot: import.meta.dirname,
  allowedDevOrigins: previewHost ? [previewHost] : undefined,
  poweredByHeader: false,
};

export default config;
