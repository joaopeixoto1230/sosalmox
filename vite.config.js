import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    // `docs/sosalmox-para-erp` é uma CÓPIA congelada das regras, feita para o
    // ERP. Rodar os testes dela aqui dobrava o total (412 em vez de 206) e,
    // pior, uma cópia desatualizada passaria verde enquanto o original mudou.
    // A cópia é atualizada de propósito, quando o pacote for reenviado.
    exclude: ['**/node_modules/**', '**/dist/**', 'docs/**'],
  },
  server: {
    proxy: {
      '/api/anthropic': {
        target: 'https://api.anthropic.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/anthropic/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.removeHeader('origin')
            proxyReq.removeHeader('referer')
          })
        },
      },
    },
  },
})
