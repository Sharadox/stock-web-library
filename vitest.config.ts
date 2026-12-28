import { mergeConfig } from "vitest/config";
import { defineLibraryTest } from "@sharadox/vitest-configuration-web-library/library-test";

// Each server test starts its own Postgres in memory (PGlite), which takes a few seconds when many start at once: the
// tests and their hooks (the migrations in `beforeAll`) get 60 seconds, not Vitest's 10.
export default mergeConfig(
  defineLibraryTest({ root: new URL("./", import.meta.url), environment: "happy-dom", react: true }),
  { test: { testTimeout: 60_000, hookTimeout: 60_000 } },
);
