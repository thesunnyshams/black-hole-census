#!/usr/bin/env node
/* Static preview server for local development. No dependencies, no build step:
   it serves the repository exactly as GitHub Pages does.

   Usage: node scripts/serve.mjs [port]
*/

import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const port = Number(process.argv[2]) || Number(process.env.PORT) || 8322;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

http.createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`);
  const requested = decodeURIComponent(url.pathname);
  const file = path.join(root, requested.endsWith("/") ? `${requested}index.html` : requested);

  /* Never serve anything outside the repository, whatever the path contains. */
  if (!file.startsWith(root + path.sep) && file !== path.join(root, "index.html")) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  fs.readFile(file, (error, body) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500, { "content-type": "text/plain; charset=utf-8" });
      response.end(error.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }
    response.writeHead(200, {
      "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store"
    });
    response.end(body);
  });
}).listen(port, () => console.log(`Black Hole Census on http://localhost:${port}`));
