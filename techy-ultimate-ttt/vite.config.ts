import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' + hash routing keeps every screen working on GitHub Pages.
export default defineConfig({
  plugins: [react()],
  base: './',
  worker: { format: 'es' },
});
