import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { commandApi } from './server/api.js';

const dataDir = fileURLToPath(new URL('./.solvana/', import.meta.url));
function attach(server) {
  server.middlewares.use(commandApi(dataDir));
}
export default defineConfig({
  plugins: [
    react(),
    { name: 'solvana-ledger', configureServer: attach, configurePreviewServer: attach },
  ],
  server: {
    host: '127.0.0.1',
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.solvana/**'] },
  },
  preview: { host: '127.0.0.1' },
});
