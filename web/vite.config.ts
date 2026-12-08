import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load .env files so the dev-proxy target is configurable per machine.
  // Defaults to :8080; override with VITE_DEV_PROXY_TARGET in web/.env when
  // the backend runs elsewhere (e.g. :8090 if 8080 is taken locally).
  const env = loadEnv(mode, ".", "");
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || "http://localhost:8080";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      // "@" -> project-root /src, so shadcn/ui and app code import from "@/...".
      alias: { "@": "/src" },
    },
    server: {
      port: 5173,
      // Proxy API calls to the Go backend during local development so the
      // browser talks to the same origin and avoids CORS. Nginx does the
      // equivalent reverse-proxy of /api in production.
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
