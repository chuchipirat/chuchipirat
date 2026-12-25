import {fileURLToPath} from "node:url";
import {defineConfig} from "vitest/config";
import react from "@vitejs/plugin-react";
import {sentryVitePlugin} from "@sentry/vite-plugin";

export default defineConfig({
  plugins: [
    react(),
    // Sentry: Source Maps + Bundle Size Analysis hochladen.
    // Wird nur aktiv wenn SENTRY_AUTH_TOKEN gesetzt ist (CI/CD Build).
    // Lokale Builds überspringen das Plugin automatisch.
    sentryVitePlugin({
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      release: {
        name: process.env.npm_package_version,
        setCommits: {
          auto: true,
        },
      },
      sourcemaps: {
        filesToDeleteAfterUpload: ["./build/**/*.map"],
      },
      bundleSizeOptimizations: {
        excludeDebugStatements: true,
        excludeReplayIframe: true,
        excludeReplayShadowDom: true,
      },
      // Plugin nur aktivieren wenn Auth-Token vorhanden (CI-Build)
      disable: !process.env.SENTRY_AUTH_TOKEN,
    }),
  ],
  server: {
    port: 3000,
  },
  build: {
    outDir: "build",
    sourcemap: true,
  },
  // In Tests keine .env-Dateien laden: Die Werte kommen fix aus `test.env`,
  // damit lokale Läufe und CI gleich sind und nie echte Hosts sehen.
  envDir: process.env.VITEST ? false : undefined,
  test: {
    globals: true,
    environment: "jsdom",
    // Jede Testdatei bekommt einen eigenen VM-Kontext statt eines eigenen
    // Prozesses: Module und jsdom starten so viel schneller (lokal 55 s -> 29 s).
    // Objekte aus Node (zum Beispiel von `structuredClone`) stammen dabei aus
    // einem anderen Realm; src/test/setup.ts gleicht das aus.
    pool: "vmThreads",
    include: [
      "{src,supabase/volumes/functions}/**/__tests__/**/*.{ts,tsx}",
      "{src,supabase/volumes/functions}/**/*.{test,spec}.{ts,tsx}",
    ],
    setupFiles: ["src/test/setup.ts"],
    env: {
      VITE_ENVIRONMENT: "DEV",
      VITE_SUPABASE_URL: "http://localhost:8000",
      VITE_SUPABASE_ANON_KEY: "test-key",
      VITE_CONFIRMATION_EMAIL_REDIRECT: "http://localhost:3000/home",
    },
    alias: [
      // Kein Test darf den echten Supabase-Client erzeugen.
      {
        find: /^.*\/supabaseClient$/,
        replacement: fileURLToPath(
          new URL(
            "./src/components/Database/__mocks__/supabaseClient.ts",
            import.meta.url,
          ),
        ),
      },
    ],
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.d.ts", "src/**/*.{test,spec}.{ts,tsx}"],
    },
  },
});
