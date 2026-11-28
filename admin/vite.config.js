import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = 'http://localhost:5000';

export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: {
    port: 5174,
    proxy: { '/api': api, '/assets': api, '/uploads': api }
  },
  build: { outDir: 'dist', emptyOutDir: true, assetsDir: 'static', chunkSizeWarningLimit: 1500 }
});
