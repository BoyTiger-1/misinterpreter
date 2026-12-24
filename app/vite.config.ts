import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5143, strictPort: true },
  preview: { port: 5143, strictPort: true },
})
