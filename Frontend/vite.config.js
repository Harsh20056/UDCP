import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // One file for all icons, instead of a tiny file for each icon that pages share
            { name: 'icons', test: /node_modules[\\/]lucide-react/, includeDependenciesRecursively: false },
          ],
        },
      },
    },
  },
})
