import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Forwards api to backend as by default browsers block pages on one port from calling another 
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
