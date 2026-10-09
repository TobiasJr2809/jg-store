import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      // La web de pruebas (modo "development") no debe aparecer en Google
      name: 'robots-por-entorno',
      transformIndexHtml(html) {
        return html.replace('%ROBOTS%', mode === 'development' ? 'noindex, nofollow' : 'index, follow')
      },
    },
  ],
}))
