import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    // The dev server may be reached through a gateway/proxy with a different Host header.
    allowedHosts: true,
    proxy: {
      // Same-origin API: the browser only ever talks to the Vite server,
      // which forwards /api requests to the Express backend.
      '/api': {
        target: 'http://localhost:4001',
        changeOrigin: true,
      },
    },
  },
});
