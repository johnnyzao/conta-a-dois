import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { localBanking } from './server/banking.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), localBanking()],
  ...(mode === 'app' && {
    base: './',
    build: {
      outDir: 'flutter_app/assets/approved',
      emptyOutDir: true,
    },
  }),
  server: { host: '127.0.0.1', port: 5178, strictPort: true },
  preview: { host: '127.0.0.1', port: 5178, strictPort: true },
}))
