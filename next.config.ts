import type { NextConfig } from "next"

const isDev = process.env.NODE_ENV === "development"

const nextConfig: NextConfig = {
  // Suppress x-powered-by: Next.js header (framework fingerprinting)
  poweredByHeader: false,

  // reactStrictMode re-enabled — Motion v12 (used project-wide) resolves the
  // AnimatePresence DOM reconciliation issue that required this workaround in v10/v11.
  // See: https://github.com/motiondivision/motion/releases/tag/12.0.0
  reactStrictMode: true,

  // Compress responses
  compress: true,

  // Allow images from common CMS/media hosts — add client domains as needed
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "cdn.sanity.io" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "images.leadconnectorhq.com" },
      { protocol: "https", hostname: "assets.cdn.filesafe.space" },
      { protocol: "https", hostname: "images.squarespace-cdn.com" },
      { protocol: "https", hostname: "img.youtube.com" },
    ],
  },

  // Security headers applied to every response
  async headers() {
    // 'unsafe-eval' is required in development:
    //   — React dev tools use eval() to reconstruct call stacks across environments
    //   — Turbopack (Next.js dev bundler) relies on eval-based source maps
    // It is intentionally excluded from the production CSP.
    const scriptSrcDev = isDev ? " 'unsafe-eval'" : ""

    return [
      // Restrict API routes to same-origin requests only
      {
        source: "/api/(.*)",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "https://www.boldpiq.com" },
          { key: "Access-Control-Allow-Methods", value: "POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), interest-cohort=(), browsing-topics=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-XSS-Protection", value: "0" },
          // Prevents cross-origin window access (Spectre mitigation). 'same-origin-allow-popups'
          // used instead of 'same-origin' to preserve GHL chat popup window functionality.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline'${scriptSrcDev} https://*.leadconnectorhq.com https://*.gohighlevel.com https://link.zip360.co.za https://js.hs-scripts.com https://cdn.socket.io https://challenges.cloudflare.com https://www.google.com https://www.gstatic.com https://recaptcha.google.com https://static.cloudflareinsights.com`,
              "style-src 'self' 'unsafe-inline' https://*.leadconnectorhq.com https://*.gohighlevel.com https://fonts.bunny.net https://www.gstatic.com",
              "img-src 'self' data: blob: https:",
              "font-src 'self' data: https://*.leadconnectorhq.com https://fonts.bunny.net https://www.gstatic.com",
              "connect-src 'self' https://services.leadconnectorhq.com https://challenges.cloudflare.com https://static.cloudflareinsights.com https://js.hs-scripts.com wss://challenges.cloudflare.com",
              "worker-src blob:",
              "frame-src https://link.zip360.co.za https://*.leadconnectorhq.com https://*.gohighlevel.com https://www.youtube.com https://www.youtube-nocookie.com https://challenges.cloudflare.com",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ]
  },
}

export default nextConfig