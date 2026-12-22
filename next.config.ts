import type { NextConfig } from "next";

// English lives at the root URLs ("/", "/products"), Arabic under "/ar".
// Internally every page is app/[lang]/..., so root URLs are rewritten to /en.
const sections = ["categories", "products", "suppliers", "buying-requests", "post-request", "join", "sign-in", "forgot-password", "reset-password", "resend-confirmation", "about", "privacy", "terms", "account", "dashboard", "admin", "articles", "editorial"];

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true, // required by the PostHog proxy
  experimental: {
    // Product photos and logos are uploaded through server actions (Vercel allows up to 4.5 MB per request).
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: { unoptimized: true },
  async rewrites() {
    return {
      beforeFiles: [
        // PostHog through our own domain, so ad-blockers don't drop analytics (EU region).
        { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
        { source: "/ingest/array/:path*", destination: "https://eu-assets.i.posthog.com/array/:path*" },
        { source: "/ingest/:path*", destination: "https://eu.i.posthog.com/:path*" },
        { source: "/", destination: "/en" },
        ...sections.map((s) => ({ source: `/${s}/:path*`, destination: `/en/${s}/:path*` })),
      ],
    };
  },
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: false },
      { source: "/en/:path*", destination: "/:path*", permanent: false },
    ];
  },
};

export default nextConfig;
