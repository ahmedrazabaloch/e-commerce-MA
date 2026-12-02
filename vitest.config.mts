import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Load process env for test configuration without inspecting secret files.
    // PostgreSQL identity integration suites require INTEGRATION_TEST_DATABASE_URL
    // (fail closed; never fall back to DATABASE_URL). fileParallelism is disabled
    // so suites sharing the integration DB cannot race BootstrapState fixtures.
    setupFiles: ["dotenv/config"],
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
