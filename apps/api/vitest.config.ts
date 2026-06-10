import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./tests/globalSetup.ts"],
    environment: "node",
    // DB-backed tests share one SQLite file; keep them sequential.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
