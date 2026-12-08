import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader: false,
  experimental: { turbopackPluginRuntimeStrategy: 'workerThreads' },
};
export default config;
