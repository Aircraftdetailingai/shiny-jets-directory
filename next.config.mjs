import { withSentryConfig } from '@sentry/nextjs/config';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const stub = (name) => path.join(root, 'lib/stubs', name);

/** @type {import('next').NextConfig} */
const CRM = 'https://crm.shinyjets.com';
const nextConfig = {
  experimental: {
    instrumentationHook: true,
  },
  webpack: (config) => {
    // three-globe statically imports hex binning (h3), WebGPU heatmaps, and
    // label/HTML helpers. This globe only uses the sphere, the objects layer,
    // and our own React card, so those modules are replaced with stubs.
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      'h3-js': stub('h3-js.js'),
      'three/webgpu': stub('three-webgpu.js'),
      'three/tsl': stub('three-tsl.js'),
      'three/examples/jsm/lines/Line2.js': stub('three-examples.js'),
      'three/examples/jsm/lines/LineGeometry.js': stub('three-examples.js'),
      'three/examples/jsm/lines/LineMaterial.js': stub('three-examples.js'),
      'three/examples/jsm/geometries/TextGeometry.js': stub('three-examples.js'),
      'three/examples/jsm/loaders/FontLoader.js': stub('three-examples.js'),
      'three/examples/jsm/renderers/CSS2DRenderer.js': stub('three-examples.js'),
    };
    return config;
  },
  async redirects() {
    return [
      { source: '/claim', destination: `${CRM}/portal/login?ref=directory-claim`, permanent: false },
      { source: '/claim/:path*', destination: `${CRM}/portal/login?ref=directory-claim`, permanent: false },
      { source: '/privacy', destination: `${CRM}/privacy`, permanent: false },
      { source: '/terms', destination: `${CRM}/terms`, permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'wvdwgiouwjvdcsuvwshd.supabase.co' },
      { protocol: 'https', hostname: 'crm.shinyjets.com' },
    ],
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG || 'shiny-jets',
  project: process.env.SENTRY_PROJECT || 'shiny-jets-directory',
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // No Sentry auth token is configured, so source maps are neither generated nor uploaded.
  sourcemaps: { disable: true },
  silent: true,
  telemetry: false,
});
