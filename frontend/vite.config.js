import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Packs the texts of one language into a few files, so a phone downloads only its own language:
 * locale-hi: everything the screens say. words-hi: names of work and cities, which a search also
 * needs in the languages that are not shown. search-hi: more words to search by.
 */
const packTexts = (id) => {
  const [, code, area] = id.match(/src\/locales\/(\w+)\/(\w+)\.json/) || []
  if (!code) return undefined
  if (area === 'search') return `search-${code}`
  return area === 'categories' || area === 'cities' ? `words-${code}` : `locale-${code}`
}

export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { output: { manualChunks: packTexts } } },
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
    },
  },
})
