import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento o cliente roda em :5173 e faz proxy de /api para o servidor Express (:8787).
// Em produção o Express serve o conteúdo de dist/ e a API na mesma origem.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true
      }
    }
  }
});
