import { defineConfig } from "vite";
export default defineConfig({
  server: {
    proxy: {
      "/api": "http://localhost:8001",
      "/media": "http://localhost:8001",
    },
  },
});


