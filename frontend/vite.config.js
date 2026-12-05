import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, /api requests are proxied to the Express server,
// so the browser sees one origin and we avoid CORS headaches.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // Put big, rarely-changing libraries in their own files so the browser can cache them
        // across deploys and the app code chunk stays small.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true, // listen on all interfaces so phones/tablets on the same Wi-Fi can open http://<your-ip>:5173
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  preview: {
    port: 4173,
    host: true,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
});
