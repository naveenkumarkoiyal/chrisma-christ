import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base './' so the static build works on any GitHub Pages repo subpath
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
