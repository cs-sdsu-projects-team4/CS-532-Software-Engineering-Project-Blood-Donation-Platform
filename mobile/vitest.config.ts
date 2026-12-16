import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Vitest config for the Expo (React Native) app's unit tests. Tests run in the
// Node environment and target framework-independent logic (booking rules and
// the API client). 'expo-secure-store' is a native module, so it is aliased to
// an in-memory stub; EXPO_PUBLIC_API_BASE_URL is set so api.ts has a base URL.
export default defineConfig({
  resolve: {
    alias: {
      "expo-secure-store": fileURLToPath(
        new URL("./test/stubs/expo-secure-store.ts", import.meta.url),
      ),
    },
  },
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    include: ["src/**/*.{test,spec}.ts", "test/**/*.{test,spec}.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      include: ["src/booking-rules.ts", "src/api.ts"],
    },
  },
});
