import { resolve } from "node:path"
import { build, type Plugin } from "vite"
import { playwright } from "@vitest/browser-playwright"
import { defineConfig } from "vitest/config"

// The application_start fixture runs inside an iframe as a classic, blocking
// script so it can start Stimulus while the document is still loading. Vite
// only serves ES modules, so bundle the fixture into an IIFE on request.
function iframeFixtures(): Plugin {
  const fixtures: Record<string, string> = {
    "/__fixtures__/application_start.js": "src/tests/fixtures/application_start/index.ts",
  }

  return {
    name: "stimulus:iframe-fixtures",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const entry = request.url && fixtures[request.url.split("?")[0]]
        if (!entry) return next()

        try {
          const output = await build({
            configFile: false,
            logLevel: "silent",
            build: {
              write: false,
              minify: false,
              lib: { entry: resolve(entry), formats: ["iife"], name: "StimulusFixture", fileName: "fixture" },
            },
          })
          const [result] = Array.isArray(output) ? output : [output]
          const [chunk] = "output" in result ? result.output : []
          response.setHeader("Content-Type", "text/javascript")
          response.end(chunk && "code" in chunk ? chunk.code : "")
        } catch (error) {
          next(error)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [iframeFixtures()],
  test: {
    include: ["src/tests/index.test.ts"],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      screenshotFailures: false,
      instances: [{ browser: "chromium" }, { browser: "firefox" }],
    },
  },
})
