import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwindcss(), ...(mode === 'demo-file' ? [viteSingleFile()] : [])],
  build: mode === 'demo-file' ? { outDir: 'dist-demo', chunkSizeWarningLimit: 1100 } : undefined,
}))
