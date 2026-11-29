import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const securityHeaders = [
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",

      // Next/React development needs eval for development debugging.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,

      "style-src 'self' 'unsafe-inline'",

      "img-src 'self' data: blob: https://*.tile.openstreetmap.org",

      "font-src 'self' data:",

      [
        "connect-src 'self'",
        "https://air-quality-api.open-meteo.com",
        "https://api.open-meteo.com",
        "https://geocoding-api.open-meteo.com",
        "https://nominatim.openstreetmap.org",
        "https://api.openaq.org",
        "https://generativelanguage.googleapis.com",
      ].join(" "),

      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;