import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const LOADING_CSS_LINK = '<link rel="stylesheet" href="/loading.css" />'

/**
 * Inline the skeleton stylesheet into index.html for production.
 *
 * The skeleton exists to paint something immediately, and a separate stylesheet is a
 * render-blocking round trip before that can happen - on the cPanel origin (HTTP/1.1, no
 * CDN) that costs more than the 2.4KB it saves. Dev keeps the <link> so the file stays
 * editable without restarting the server.
 */
function inlineLoadingCss() {
  return {
    name: 'jsan-inline-loading-css',
    apply: 'build' as const,
    transformIndexHtml(html: string) {
      if (!html.includes(LOADING_CSS_LINK)) {
        throw new Error('inline-loading-css: the loading.css <link> in index.html has changed; update vite.config.ts')
      }
      const css = readFileSync('public/loading.css', 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s*([{}:;,>])\s*/g, '$1')
        .trim()
      return html.replace(LOADING_CSS_LINK, `<style>${css}</style>`)
    },
  }
}

export default defineConfig({
  plugins: [react(), inlineLoadingCss()],
  server: {
    port: 3000,
    open: true,
    // In dev, proxy the PHP API to the live server so /admin works locally.
    proxy: {
      '/api': {
        target: 'https://www.jsanconsulting.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1000,
    assetsInlineLimit: 4096,
    minify: 'esbuild',
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'maps': ['maplibre-gl', '@maptiler/sdk'],
          'motion': ['framer-motion'],
          'particles': ['@tsparticles/react', '@tsparticles/slim'],
          'icons': ['lucide-react'],
        },
      },
    },
  },
})
