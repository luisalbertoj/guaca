// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite on web loads SQLite as WebAssembly.
config.resolver.assetExts.push('wasm');

// Drizzle migrations are imported as .sql source files (inlined by babel-plugin-inline-import).
config.resolver.sourceExts.push('sql');

// SharedArrayBuffer (needed by expo-sqlite on web) requires cross-origin isolation.
// `require-corp`, not the `credentialless` from the Expo docs: Safari (every iOS browser) does not
// support `credentialless`. Production serves the same headers from public/_headers.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
