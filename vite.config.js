import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    assetsDir: "bundle",
    sourcemap: false,
  },
  test: {
    environment: "happy-dom",
    setupFiles: ["./tests/setup.js"],
  },
});
