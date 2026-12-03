import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { spawn } from 'child_process';
import net from 'net';

const useRemote = process.env.USE_REMOTE === 'true';
const targetHttp = useRemote ? 'https://cogniscan-ew.onrender.com' : 'http://localhost:8000';
const targetWs = useRemote ? 'wss://cogniscan-ew.onrender.com' : 'ws://localhost:8000';

/**
 * Ensures the local COGNISCAN-EW simulation backend (server.mjs) is running on port 8000
 * during `vite` dev so START / STEP / BENCHMARK / LIVE FEED work reliably offline.
 */
function localBackendPlugin() {
  let child = null;
  return {
    name: 'cogniscan-local-backend',
    configureServer(server) {
      if (useRemote) return;
      const probe = net.createConnection({ port: 8000, host: '127.0.0.1' });
      probe.once('connect', () => {
        probe.destroy();
      });
      probe.once('error', () => {
        probe.destroy();
        if (!child) {
          child = spawn(process.execPath, ['server.mjs'], {
            cwd: process.cwd(),
            stdio: 'inherit',
          });
          const cleanup = () => {
            if (child && !child.killed) {
              child.kill();
              child = null;
            }
          };
          server.httpServer?.once('close', cleanup);
          process.once('exit', cleanup);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    localBackendPlugin(),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: targetHttp,
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: targetWs,
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
