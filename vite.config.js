import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// When deploying to GitHub Pages the site is served from /<repo-name>/,
// so the deploy workflow passes BASE_PATH=/<repo-name>/ at build time.
// Locally (dev and npm run build without BASE_PATH) it stays at "/".
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
