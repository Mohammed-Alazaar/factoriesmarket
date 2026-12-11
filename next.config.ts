import type { NextConfig } from "next";

// English lives at the root URLs ("/", "/products"), Arabic under "/ar".
// Internally every page is app/[lang]/..., so root URLs are rewritten to /en.
const sections = ["products", "suppliers", "buying-requests", "post-request", "join", "sign-in", "about", "account"];

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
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
