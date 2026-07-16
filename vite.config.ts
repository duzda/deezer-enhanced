import { defineConfig } from "vite";

// https://vitejs.dev/config
export default defineConfig({
  build: {
    sourcemap: true,
    rollupOptions: {
      external:
        process.platform === "linux" ? [] : ["@jellybrick/mpris-service"],
    },
  },
});
