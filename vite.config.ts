import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

const useHttps = process.env.HTTPS === 'true'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    ...(useHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      includeManifestIcons: false,

      manifest: {
        name: 'PolyCrafy Calculator',
        short_name: 'PolyCrafy',
        description: 'Estimate 3D printing costs, selling price and profit.',
        theme_color: '#f7f6f2',
        background_color: '#f7f6f2',
        display: 'standalone',
        icons: [
          ...[64, 192, 512].map((size) => ({
            src: `pwa-${size}x${size}.png`,
            sizes: `${size}x${size}`,
            type: 'image/png',
          })),
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        start_url: './',
        scope: './',
        categories: ['business', 'productivity', 'utilities'],
      },

      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
        navigateFallback: 'index.html',
      },

      devOptions: {
        enabled: true,
        navigateFallback: 'index.html',
        suppressWarnings: true,
        type: 'module',
      },
    }),
  ],
})
