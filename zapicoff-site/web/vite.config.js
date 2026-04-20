import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const API_TARGET = process.env.VITE_API_TARGET || 'http://127.0.0.1:8080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true }
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-router')) return 'router';
            if (id.includes('motion')) return 'motion';
            if (id.includes('@phosphor-icons')) return 'icons';
            if (id.includes('lenis')) return 'lenis';
            return 'vendor';
          }
          if (id.includes('/src/pages/cabinet/')) return 'cabinet';
          if (id.includes('/src/components/landing/')) return 'landing';
        }
      }
    }
  }
});
