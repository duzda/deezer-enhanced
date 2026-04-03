import { resolve } from 'path';

import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    sourcemap: true,
    commonjsOptions: {
      include: [/node_modules/, /generated/],
    },
  },
  resolve: {
    alias: {
      '@winrt': resolve(__dirname, 'generated/index.mjs'),
    },
  },
  define: {
    // This allows us to know the platform at compile time rather
    // than at runtime. Compile time variable allows us to enforce
    // proper tree-shaking, which is required to correctly choose
    // dependencies for platform specific code.
    __TARGET_PLATFORM__: JSON.stringify(
      process.env.BUILD_TARGET || process.platform
    ),
  },
});
