import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Several lockfiles exist on this machine; pin the workspace root to this
  // folder so Turbopack's file tracing and env resolution stay correct.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
