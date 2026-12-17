import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    // Makes Ajo Book installable and lets it open with no data once it has loaded once
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'reminders-sw.js'],
      manifest: {
        name: 'Ajo Book',
        short_name: 'Ajo Book',
        description: 'Keep track of your ajo: who has paid, whose turn, and reminders.',
        lang: 'en-NG',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf6ee',
        theme_color: '#23356b',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        // Collection-day notifications (see src/data/phoneReminders.ts)
        importScripts: ['reminders-sw.js'],
      },
    }),
  ],
})
