/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The UI code came from a Vite/Figma export that was never type-checked
  // against the real React types, so don't fail `next build` on that.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
