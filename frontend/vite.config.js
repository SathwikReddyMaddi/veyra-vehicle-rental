import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const api = env.VITE_API_URL;
  if (!api || !api.endsWith("/api/v1/")) {
    throw new Error("Set VITE_API_URL to the API base ending in /api/v1/.");
  }
  const target = api.startsWith("http") ? new URL(api).origin : undefined;
  const domain = env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL;
  return {
    plugins: [
      {
        name: "veyra-social-preview",
        transformIndexHtml(html) {
          return html.replaceAll(
            "__PUBLIC_ORIGIN__",
            domain ? "https://" + domain : "",
          );
        },
      },
    ],
    server: { proxy: target ? { "/media": target } : {} },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("/react-day-picker/")) return "calendar";
            if (id.includes("/framer-motion/") || id.includes("/motion-dom/"))
              return "motion";
          },
        },
      },
    },
  };
});
