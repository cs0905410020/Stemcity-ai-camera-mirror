import type { NextConfig } from 'next';
import path from 'node:path';
const config: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: path.resolve(__dirname, '..') },
  experimental: { turbopackPluginRuntimeStrategy: 'workerThreads' },
};
export default config;
