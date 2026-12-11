import { readFileSync } from "node:fs"
import { defineConfig } from "rolldown"

const { version } = JSON.parse(readFileSync("./package.json", "utf8"))
const year = new Date().getFullYear()
const banner = `/*\nStimulus ${version}\nCopyright © ${year} Basecamp, LLC\n */`

const input = "src/index.js"
const transform = {
  target: "es2017",
}

export default defineConfig([
  {
    input,
    transform,
    context: "window",
    output: [
      {
        name: "Stimulus",
        file: "dist/stimulus.umd.js",
        format: "umd",
        banner,
        strict: true,
        esModule: true,
        generatedCode: {
          symbols: false,
        },
      },
      {
        file: "dist/stimulus.js",
        format: "es",
        banner,
      },
    ],
  },
  {
    input,
    transform,
    context: "window",
    output: {
      file: "dist/stimulus.min.js",
      format: "es",
      postBanner: banner,
      sourcemap: true,
      minify: true,
    },
  },
])
