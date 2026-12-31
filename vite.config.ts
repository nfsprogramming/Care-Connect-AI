import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

const nvidiaProxy = {
  '/api/nvidia': {
    target: 'https://integrate.api.nvidia.com',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/nvidia/, ''),
  },
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Caches the app shell so it opens without a network. API calls are never cached.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'icon-192.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//] },
      manifest: {
        name: 'CareConnect AI', short_name: 'CareConnect', description: 'Health information and visit preparation',
        theme_color: '#6d28d9', background_color: '#f4f3ff', display: 'standalone', start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        ],
      },
    }),
  ],
  server: {
    port: 5180,
    proxy: nvidiaProxy,
  },
  preview: {
    proxy: nvidiaProxy,
  },
})
