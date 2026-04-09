import { createReadStream, existsSync } from "node:fs"
import { stat } from "node:fs/promises"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const distDir = path.join(__dirname, "dist")
const port = process.env.PORT || 3000

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
}

function setContentType(filePath, res) {
  const ext = path.extname(filePath).toLowerCase()
  if (mimeTypes[ext]) {
    res.setHeader("Content-Type", mimeTypes[ext])
  }
}

function setCacheHeaders(filePath, res) {
  const fileName = path.basename(filePath)
  const isIndexHtml = fileName === "index.html"
  const isStaticAsset = filePath.includes(`${path.sep}assets${path.sep}`)

  if (isIndexHtml) {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate")
    return
  }

  if (isStaticAsset) {
    // Vite build output contains fingerprinted file names, safe for long-term cache.
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable")
    return
  }

  res.setHeader("Cache-Control", "public, max-age=3600")
}

function writeServerLog(level, message, extra = {}) {
  const payload = {
    time: new Date().toISOString(),
    level,
    message,
    ...extra
  }
  if (level === "error") {
    console.error(JSON.stringify(payload))
    return
  }
  console.log(JSON.stringify(payload))
}

const server = http.createServer(async (req, res) => {
  const reqPath = decodeURIComponent((req.url || "/").split("?")[0])
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, "")

  let targetPath = path.join(distDir, safePath === "/" ? "index.html" : safePath)

  try {
    const targetStat = await stat(targetPath).catch(() => null)
    if (!targetStat || targetStat.isDirectory()) {
      targetPath = path.join(distDir, "index.html")
    }

    if (!existsSync(targetPath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" })
      res.end("Not Found")
      return
    }

    setContentType(targetPath, res)
    setCacheHeaders(targetPath, res)
    createReadStream(targetPath).pipe(res)
  } catch {
    writeServerLog("error", "Failed to serve static file", {
      path: safePath,
      method: req.method,
      targetPath
    })
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" })
    res.end("Internal Server Error")
  }
})

server.listen(port, () => {
  console.log(`Server is running on port ${port}`)
})
