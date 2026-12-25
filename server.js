// Local static server + localhost-only config proxy for Google Maps Platform API key.
// Reads GOOGLE_MAPS_API_KEY from .env (never hardcoded, never logged).
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const HOST = "127.0.0.1";

function loadEnvKey() {
  const envPath = path.join(ROOT_DIR, ".env");
  try {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf8");
      const match = content.match(/^\s*GOOGLE_MAPS_API_KEY\s*=\s*([^\r\n#]+)/m);
      if (match) {
        return match[1].trim().replace(/^["']|["']$/g, "");
      }
    }
  } catch (_) {
    // Ignore read errors and fall back to process.env
  }
  return (process.env.GOOGLE_MAPS_API_KEY || "").trim();
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
  let pathname;
  try {
    pathname = decodeURIComponent(reqUrl.pathname);
  } catch (_) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request: invalid URL encoding");
    return;
  }

  // Strictly localhost-only config endpoint (never log the key)
  if (pathname === "/api/config") {
    const remote = req.socket.remoteAddress || "";
    const isLocal = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
    if (!isLocal) {
      res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Forbidden" }));
      return;
    }
    const key = loadEnvKey();
    res.writeHead(200, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end(JSON.stringify({
      hasMapsKey: Boolean(key),
      mapsApiKey: key || null
    }));
    return;
  }

  // Prevent access to dotfiles like .env
  const normalized = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
  if (normalized.split(path.sep).some(seg => seg.startsWith(".") && seg.length > 1)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  let filePath = path.join(ROOT_DIR, normalized === "/" ? "index.html" : normalized);
  const rel = path.relative(ROOT_DIR, filePath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found: " + pathname);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const isCacheableStatic = /^assets[\\/]|^vendor[\\/]/.test(rel) && (ext === ".jpg" || ext === ".jpeg" || ext === ".png" || ext === ".webp" || ext === ".js" || ext === ".mjs");
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": isCacheableStatic ? "public, max-age=3600" : "no-store"
      });
      res.end(data);
    });
  });
});

server.listen(PORT, HOST, () => {
  const hasKey = Boolean(loadEnvKey());
  console.log(`[SCU Jiang'an 3D] Server running at http://${HOST}:${PORT}`);
  console.log(`[SCU Jiang'an 3D] Google Maps API Key configured: ${hasKey ? "YES" : "NO"}`);
});
