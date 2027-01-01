

const backendUrl = (process.env.BACKEND_URL || 'http://127.0.0.1:5298').replace(/\/+$/, '');
const backendOrigin = new URL(backendUrl);
const localHosts = ['localhost', '127.0.0.1', '[::1]'];

const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  env: {
    NEXT_PUBLIC_PROJECT_CLOCK_ORIGIN: localHosts.includes(backendOrigin.hostname) ? backendOrigin.origin : '',
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
