import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/ — keep in sync with the repo name.
  base: '/neon-rash/',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
})
