import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      input: { simulator: 'index.html', api: 'api/index.html' },
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/katex/')) return 'math'
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
})
