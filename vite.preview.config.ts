import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// One-file build used for shareable previews (everything inlined into index.html).
// Previews run where calls to other sites are blocked, so they stay in example mode
// with records on the device only.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  define: {
    'import.meta.env.VITE_SUPABASE_URL': '""',
    'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '""',
  },
  build: { outDir: 'dist-preview', assetsInlineLimit: 100000000 },
})
