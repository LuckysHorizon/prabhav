import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";
const policy = [
  "default-src 'self'",
  // Next.js starts the page with inline scripts, so these must be allowed. The person cut-out in app/looks/person.ts is WebAssembly.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self'",
  // A rehearsal's sound goes straight to Sarvam's Voice Agents.
  "connect-src 'self' wss://apps.sarvam.ai",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...process.env.VERCEL ? ["upgrade-insecure-requests"] : [],
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  // The connector reads the skills while it runs.
  outputFileTracingIncludes: { "/api/mcp": ["./skills/**/*"] },
  env: { ON_VERCEL: process.env.VERCEL ?? "" },
  headers: async () => [{
    source: "/(.*)",
    headers: [
      { key: "Content-Security-Policy", value: policy },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=(), payment=(), usb=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ],
  }, { source: "/vision/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] }, { source: "/launch/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] }],
};
export default config;
