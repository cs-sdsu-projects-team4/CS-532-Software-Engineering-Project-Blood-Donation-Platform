import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Vitest configuration for the web dashboard's unit and component tests.
// Kept separate from vite.config.ts so the app build never pulls in test-only
// plugins. jsdom gives component tests a DOM; the setup file wires in the
// jest-dom matchers and cleans up between tests.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": "/src" },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      include: ["src/lib/**", "src/components/**", "src/hooks/**"],
    },
  },
});
