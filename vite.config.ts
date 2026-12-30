import { cpSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Fonts and image decoders the PDF reader loads only when a document needs them (scanned plans, missing fonts)
function outilsPdf(): Plugin {
  let sortie = 'dist'
  return { name: 'outils-pdf', apply: 'build', configResolved(c) { sortie = c.build.outDir }, closeBundle() { for (const d of ['wasm', 'standard_fonts']) cpSync(`node_modules/pdfjs-dist/${d}`, `${sortie}/pdf/${d}`, { recursive: true }) } }
}

export default defineConfig({
  plugins: [react(), outilsPdf()],
  base: '/ets-vandaele/',
})
