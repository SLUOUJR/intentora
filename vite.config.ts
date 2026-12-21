import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: {
    port: 5173,
    strictPort: true,
    // Lets `tailscale serve` share the dev server across a private tailnet (e.g. to test on a phone).
    allowedHosts: ['.ts.net'],
  },
  build: {
    rolldownOptions: {
      output: {
        // Vendor code changes far less often than the app, so it gets long-lived cache entries.
        codeSplitting: {
          groups: [
            { name: 'canvas', test: /node_modules[\\/](konva|react-konva|react-reconciler|its-fine)/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor', test: /node_modules/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
