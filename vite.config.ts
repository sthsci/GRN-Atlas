import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: { output: { manualChunks: { math: ['katex'], react: ['react', 'react-dom/client'] } } },
  },
  test: { include: ['tests/**/*.test.ts'] },
})
