import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // "npm run dev:real" (vite --mode real) desliga os mocks sem precisar de arquivo .env versionado
  if (mode === 'real') process.env.VITE_USE_MOCKS = 'false';

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      // Encaminha as chamadas "/api" para o backend (porta padrão 3000)
      proxy: {
        '/api': 'http://localhost:3000',
      },
    },
  };
});
