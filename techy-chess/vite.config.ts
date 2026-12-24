import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' + hash routing keeps every screen working on GitHub Pages
// (and from file://-style static hosting) with no 404s on refresh.
export default defineConfig({
  plugins: [react()],
  base: './',
  worker: { format: 'es' },
});
