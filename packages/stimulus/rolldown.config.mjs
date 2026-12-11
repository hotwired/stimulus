import { defineConfig } from "rolldown"

const umd = {
  format: "umd",
  strict: true,
  esModule: true,
  generatedCode: {
    symbols: false,
  },
}

export default defineConfig([
  {
    input: "index.js",
    context: "window",
    output: [
      {
        ...umd,
        name: "Stimulus",
        file: "dist/stimulus.umd.js",
      },
      {
        format: "es",
        file: "dist/stimulus.js",
      },
    ],
  },
  {
    input: "webpack-helpers.js",
    context: "window",
    output: [
      {
        ...umd,
        name: "StimulusWebpackHelpers",
        file: "dist/webpack-helpers.umd.js",
      },
      {
        format: "es",
        file: "dist/webpack-helpers.js",
      },
    ],
  },
])
