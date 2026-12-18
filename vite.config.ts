import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 1000000 },
  server: { watch: { ignored: ['**/tmp/**', '**/media/**'] } },
})
