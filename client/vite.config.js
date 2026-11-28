import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  // Build stamp, used to make browsers fetch the new chatbot.js after every deploy.
  define: { __BUILD__: JSON.stringify(Date.now().toString(36)) },
  server: {
    port: 5173,
    proxy: { '/api': api, '/assets': api, '/uploads': api }
  },
  // "/assets" is reserved for the hospital's images/CSS served by the API server.
  build: { outDir: 'dist', emptyOutDir: true, assetsDir: 'static' }
});
