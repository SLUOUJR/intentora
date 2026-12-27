import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import pkg from './package.json' with { type: 'json' };

// In development the API runs inside the Vite server, so one command gives the
// full app with hot reload. Production uses server/index.ts instead.
function intentoraApi(): Plugin {
  return {
    name: 'intentora-api',
    apply: 'serve',
    async configureServer(server) {
      const [{ createApp }, { openDatabase }, { readConfig }, { openVault }] = await Promise.all([import('./server/app'), import('./server/db'), import('./server/config'), import('./server/vault')]);
      const { dataDir, secretKey } = readConfig();
      const handle = createApp({ db: openDatabase(dataDir), staticDir: null, vault: openVault(dataDir, secretKey) });
      server.middlewares.use((request, response, next) => {
        if (request.url?.startsWith('/api/') || request.url?.startsWith('/preview/')) void handle(request, response);
        else next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), intentoraApi()],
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
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
});
