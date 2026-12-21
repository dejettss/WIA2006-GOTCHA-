import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative paths, so the build also works in a subfolder such as GitHub Pages.
export default defineConfig({ base: './', plugins: [react(), tailwindcss()] })
