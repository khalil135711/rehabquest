import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// base './' -> dist/ works from any folder or static host; es2018 -> older TV browsers
// "npm run dev:https" serves a self-signed https page: browsers only allow the camera on https or localhost
export default defineConfig(({ mode }) => ({
  base: './',
  build: { target: 'es2018' },
  server: { host: true },
  plugins: mode === 'https' ? [basicSsl()] : []
}))
