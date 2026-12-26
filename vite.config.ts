import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // The player, and the editor at /editor/ (its own entry, so its code
      // never loads for players).
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        editor: resolve(import.meta.dirname, "editor/index.html"),
      },
    },
  },
  server: {
    // Its own port, so that Xword SG can run beside it.
    port: 5174,
    proxy: {
      "/api": { target: "https://cryptic.jeremyy.dev", changeOrigin: true },
    },
  },
});
