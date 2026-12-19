import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.tsx", "src/server.ts"],
  format: ["esm", "cjs"],
  outDir: "dist",
  target: "es2022",
  platform: "neutral",
  clean: true,
  sourcemap: true,
  splitting: true,
  dts: false, // declarations are emitted by tsc (tsconfig.build.json)
  // dependencies and peer dependencies are never bundled
  skipNodeModulesBundle: true,
  outExtension: ({ format }) => ({ js: format === "cjs" ? ".cjs" : ".js" }),
});
