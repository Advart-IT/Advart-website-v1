import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js"

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static site: `npm run build` writes plain files to out/, which nginx serves (no Node server, no pm2).
  // trailingSlash stays off so every address stays as it was (/aboutus is out/aboutus.html).
  output: "export",
  images: {
    unoptimized: true,
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
}

export default (phase) => ({
  ...nextConfig,
  // Keep production builds from overwriting a running development server's cache.
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
})
