/** @type {import("next").NextConfig} */

const previewHost = process.env.CODEX_PREVIEW_HOST;
const config = {
  outputFileTracingRoot: import.meta.dirname,
  allowedDevOrigins: previewHost ? [previewHost] : undefined,
  poweredByHeader: false,
  env: { NEXT_PUBLIC_SHIPMAS_SITES_BROWSER: "0" },
};

export default config;
