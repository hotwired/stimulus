import path from "node:path"
import { fileURLToPath } from "node:url"
import express from "express"
import { createServer } from "vite"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()
const port = 9000
const viewPath = path.join(__dirname, "views")
const viewEngine = "ejs"

const vite = await createServer({
  root: __dirname,
  configFile: false,
  appType: "custom",
  server: { middlewareMode: true },
  resolve: {
    alias: {
      "@hotwired/stimulus": path.resolve(__dirname, "../src/index.ts"),
    },
  },
})

app.set("views", viewPath)
app.set("view engine", viewEngine)

app.use(vite.middlewares)

const pages = [
  { path: "/hello", title: "Hello" },
  { path: "/clipboard", title: "Clipboard" },
  { path: "/slideshow", title: "Slideshow" },
  { path: "/content-loader", title: "Content Loader" },
  { path: "/tabs", title: "Tabs" },
]

app.get("/", (req, res) => {
  res.redirect(pages[0].path)
})

app.get("/uptime", (req, res) => {
  res.send(`<span data-content-loader-target="item">${process.uptime().toString()}</span>`)
})

app.get("/:page", (req, res, next) => {
  const currentPage = pages.find((page) => page.path == req.path)

  if (!currentPage) return next()

  res.render(req.params.page, { pages, currentPage }, async (error, html) => {
    if (error) return next(error)

    try {
      res.send(await vite.transformIndexHtml(req.originalUrl, html))
    } catch (error) {
      next(error)
    }
  })
})

app.listen(port, () => {
  console.log(`Listening on http://localhost:${port}/`)
})
