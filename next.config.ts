import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const withMDX = createMDX({});

const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "mdx"],
  trailingSlash: false,
  redirects: async () => [
    {
      source: "/:path*",
      has: [
        {
          type: "host",
          value: "agiletoolhub.com",
        },
        {
          type: "header",
          key: "x-forwarded-proto",
          value: "http",
        },
      ],
      destination: "https://agiletoolhub.com/:path*",
      permanent: true,
    },
    {
      source: "/:path*",
      has: [
        {
          type: "host",
          value: "www.agiletoolhub.com",
        },
      ],
      destination: "https://agiletoolhub.com/:path*",
      permanent: true,
    },
  ],
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 31536000, // 1 year
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      // World Skill Battle pages must not be served stale from a browser
      // cache: a cached page keeps an old build, including whether scores go
      // online, for up to a day. Browsers revalidate every visit; the CDN still
      // serves the static page. The last matching rule wins, so this overrides
      // the site-wide value above. The game's api/ routes are excluded because
      // they set their own Cache-Control (CDN-cached rankings, no-store writes).
      ...[
        "/games/world-skill-battle",
        "/games/world-skill-battle/:path((?!api(?:/|$)).*)",
      ].map(
        (source) => ({
          source,
          headers: [
            { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
          ],
        }),
      ),
      {
        // These endpoints are public machine-readable resources for agents and
        // integrations, but they are not search landing pages.
        source: "/api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/downloads/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      },
      {
        source: "/openapi.json",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/llms.txt",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default withMDX(nextConfig);
