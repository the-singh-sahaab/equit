import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname } from 'node:path'
export function serve(folder, port = 0, models = false, isolate = !models) {
  const server = createServer((req, res) => {
    const file = req.url === '/' ? 'index.html' : req.url.slice(1)
    if (!/^[\w-][\w.-]*$/.test(file)) {
      res.writeHead(404).end()
      return
    }
    const path = (models && /\.(onnx|bin|json)$/.test(file) ? 'models' : folder) + '/' + file
    const stat = statSync(path, { throwIfNoEntry: false })
    if (!stat?.isFile()) {
      res.writeHead(404).end()
      return
    }
    const type = {
      '.svg': 'image/svg+xml',
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript',
      '.mjs': 'text/javascript',
      '.css': 'text/css',
      '.wasm': 'application/wasm',
    }[extname(file)]
    res.writeHead(200, {
      ...(isolate
        ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }
        : {}),
      'Content-Type': type ?? 'application/octet-stream',
      'Content-Length': stat.size,
      'X-Content-Type-Options': 'nosniff',
    })
    createReadStream(path).pipe(res)
  })
  return new Promise((resolve, reject) =>
    server
      .once('error', reject)
      .listen(port, '127.0.0.1', () =>
        resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }),
      ),
  )
}
if (import.meta.main) console.log((await serve('dist/web', 4173)).url)
