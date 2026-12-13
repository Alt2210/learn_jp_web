// API_ORIGIN is the HTTPS origin of the deployed NestJS service (without /api).
const backend = new URL(process.env.API_ORIGIN || 'https://backend-not-configured.invalid');
if (
  backend.protocol !== 'https:' ||
  backend.username ||
  backend.password ||
  backend.pathname !== '/' ||
  backend.search ||
  backend.hash ||
  backend.hostname.endsWith('.invalid')
) {
  throw new Error('Set API_ORIGIN to the HTTPS origin of the deployed backend.');
}

export const config = {
  framework: 'vite',
  installCommand: 'npm ci --include=dev',
  buildCommand: 'npm run build:web',
  outputDirectory: 'apps/web/dist',
  rewrites: [
    { source: '/api/:path*', destination: `${backend.origin}/api/:path*` },
    { source: '/((?!api(?:/|$)).*)', destination: '/index.html' },
  ],
};
