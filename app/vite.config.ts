import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 5173,
    host: true
  },
  preview: {
    port: 5173,
    host: true
  },
  build: {
    // Otimizações para PWA e Vercel
    target: 'es2015',
    minify: 'esbuild',
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const moduleId = id.replace(/\\/g, '/')
          // Mantém o helper CommonJS junto do React; caso ele caia no chunk de
          // i18n, forma-se um ciclo React -> i18n -> React no primeiro boot.
          if (moduleId.includes('commonjsHelpers')) return 'react-vendor'
          if (!moduleId.includes('/node_modules/')) return undefined
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(moduleId)) return 'react-vendor'
          if (moduleId.includes('/node_modules/@supabase/')) return 'supabase'
          if (moduleId.includes('/node_modules/react-router')) return 'router'
          if (moduleId.includes('/node_modules/i18next/') || moduleId.includes('/node_modules/react-i18next/')) return 'i18n'
          if (moduleId.includes('/node_modules/framer-motion/') || moduleId.includes('/node_modules/motion-')) return 'motion'
          if (moduleId.includes('/node_modules/sonner/')) return 'toast'
          return undefined
        }
      }
    }
  },
  // Configurações para PWA
  define: {
    __PWA_VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0')
  },
  // Configurações específicas para Vercel
  optimizeDeps: {
    include: ['react', 'react-dom', '@supabase/supabase-js', 'react-router-dom']
  }
})
