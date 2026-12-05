import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api goes to the local backend in development, mirroring the Vercel rewrite in
// production, so the session cookie is always same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": process.env.API_PROXY_TARGET || "http://localhost:4000",
    },
  },
});
