import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { devAuth } from './worker/dev.ts'
import { offline } from './offline.plugin.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), devAuth(), offline()],
  // .dev.vars holds secrets, so the dev server must never send it to a browser.
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '.dev.vars*'] } },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
})
