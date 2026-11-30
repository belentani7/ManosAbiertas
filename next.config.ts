import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output:
    process.env.VERCEL === "1" || process.env.NEXT_OUTPUT_MODE === "netlify"
      ? undefined
      : process.env.NEXT_OUTPUT_MODE === "export"
      ? "export"
      : "standalone",
  images: {
    unoptimized: true,
  },
  // Disable API routes for static export
  ...(process.env.NEXT_OUTPUT_MODE === "export" && {
    experimental: {
    },
  }),
  /* config options here */
  reactStrictMode: true,
  // 8 CPUs con 16 GB agotan la zona V8 al prerenderizar ~874 páginas
  // ("Zone Allocation failed"). Dos workers mantienen el build reproducible en
  // esta máquina y siguen siendo suficientes en Vercel (2 cores).
  experimental: { cpus: 2 },
  typescript: {
    // ignoreBuildErrors was previously `true`, which hides type errors and can ship
    // runtime bugs. Kept `false` to enforce type safety; fix any reported TS errors
    // instead of re-enabling this flag.
    ignoreBuildErrors: false,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // next/dynamic (ssr:false) + JSON-LD inject inline scripts;
              // framer-motion / next-themes use inline styles.
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              // All API calls (/api/chat, /api/cv/* ...) are same-origin.
              "connect-src 'self'",
              // Self-hosted next/font + app icons.
              "font-src 'self'",
              "img-src 'self' data: blob:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "worker-src 'self'",
              "manifest-src 'self'",
            ].join("; "),
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "off",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/api",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "Pragma", value: "no-cache" },
          { key: "Content-Security-Policy", value: "default-src 'none'; base-uri 'none'; frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store, max-age=0" },
          { key: "Pragma", value: "no-cache" },
          { key: "Content-Security-Policy", value: "default-src 'none'; base-uri 'none'; frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};

export default nextConfig;
