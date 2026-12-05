import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite'

// https://vitejs.dev/config
export default defineConfig({
  build: {
    sourcemap: true,
  },
  plugins: [
    tailwindcss(),
  ]
});
