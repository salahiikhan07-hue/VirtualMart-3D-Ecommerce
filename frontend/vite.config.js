import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const { VM_API_PROXY } = loadEnv(mode, process.cwd(), 'VM_')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { '/api': VM_API_PROXY || 'http://localhost:8080' },
    },
  }
})
