import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // During development, the Vite server passes any request starting with /api
    // on to the FastAPI backend. The browser only ever talks to Vite, so the
    // frontend can use short URLs like /api/deals and needs no CORS setup.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
