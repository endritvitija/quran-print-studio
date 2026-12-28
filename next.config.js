/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  webpack(config, { isServer }) {
    // Load the Node version of Playwright before Next resolves ESM externals.
    if (isServer) config.externals.unshift({ 'playwright-core': 'commonjs playwright-core' });
    config.module.rules.push({
      test: /\.svg$/i,
      resourceQuery: /^\?raw$/,
      type: 'asset/source',
    });
    return config;
  },
};
