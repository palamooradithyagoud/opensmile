import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env': {},
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    fs: {
      allow: ['..'],
    },
  },
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, 'src') },
      { find: /^zustand\/vanilla$/, replacement: path.resolve(__dirname, 'node_modules/zustand/esm/vanilla.mjs') },
      { find: /^zustand\/react$/, replacement: path.resolve(__dirname, 'node_modules/zustand/esm/react.mjs') },
      { find: /^zustand\/middleware$/, replacement: path.resolve(__dirname, 'node_modules/zustand/esm/middleware.mjs') },
      { find: /^zustand\/shallow$/, replacement: path.resolve(__dirname, 'node_modules/zustand/esm/shallow.mjs') },
      { find: /^zustand\/traditional$/, replacement: path.resolve(__dirname, 'node_modules/zustand/esm/traditional.mjs') },
      { find: /^zustand$/, replacement: path.resolve(__dirname, 'node_modules/zustand/esm/index.mjs') },
      { find: /^lucide-react$/, replacement: path.resolve(__dirname, 'node_modules/lucide-react/dist/esm/lucide-react.mjs') },
    ],
  },
});

