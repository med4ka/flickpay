import type { NextConfig } from "next";

// The Go API. Server-side only: the browser never calls it directly, so no
// CORS preflight is involved and the dashboard works on any host or port.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8099";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Opening the dev server at 127.0.0.1:3000 (instead of localhost:3000) counts
  // as a cross-origin request for HMR, so Next answers 403 and the page never
  // hydrates. Both spellings are the same machine.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_URL}/api/:path*`,
      },
    ];
  },
  async redirects() {
    // The PRD names the dashboard "/app"; keep that link working.
    return [
      { source: "/app", destination: "/dashboard", permanent: false },
      { source: "/app/:path*", destination: "/dashboard/:path*", permanent: false },
    ];
  },
};

export default nextConfig;
