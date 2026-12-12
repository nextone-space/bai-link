import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { CONTENT, loadContent, lockWarnings } from "./scripts/content-lib";
import { compileExercise } from "./src/engine/compile";

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".pdf": "application/pdf" };

/** Dev: phục vụ content/ tại /exercises/, sinh manifest và mô hình bài mỗi lần gọi, reload khi file đổi. */
function contentPlugin(): Plugin {
  return {
    name: "bai-link-content",
    configureServer(server) {
      server.watcher.add(CONTENT);
      const reload = (f: string) => { if (f.startsWith(CONTENT)) server.ws.send({ type: "full-reload" }); };
      server.watcher.on("change", reload); server.watcher.on("add", reload); server.watcher.on("unlink", reload);
      server.middlewares.use(async (req, res, next) => {
        const url = decodeURIComponent((req.url ?? "").split("?")[0]);
        if (!url.startsWith("/exercises/")) return next();
        const rel = url.slice("/exercises/".length);
        const send = (code: number, body: string | Buffer, type = "application/json") => { res.statusCode = code; res.setHeader("Content-Type", type); res.setHeader("Cache-Control", "no-store"); res.end(body); };
        try {
          if (rel === "manifest.json") {
            const L = await loadContent();
            const m = { ...L.manifest, errors: [...L.errors, ...lockWarnings(L.exercises).map((w) => ({ path: w.path, issues: [{ line: 0, message: "(cảnh báo) " + w.message }] }))] };
            return send(200, JSON.stringify(m));
          }
          if (rel.startsWith("_keys/")) {
            const L = await loadContent(); const k = L.keys.find((x) => `${x.id}@v${x.version}.json` === rel.slice(6));
            return k ? send(200, JSON.stringify(k)) : send(404, "{}");
          }
          if (rel.endsWith(".json") && /\.(md|html)\.json$/.test(rel)) {
            const f = path.join(CONTENT, rel.slice(0, -5));
            if (!f.startsWith(CONTENT) || !fs.existsSync(f)) return send(404, "{}");
            const r = await compileExercise(fs.readFileSync(f, "utf8"), rel.slice(0, -5));
            return r.exercise ? send(200, JSON.stringify(r.exercise)) : send(422, JSON.stringify({ errors: r.issues }));
          }
          const f = path.join(CONTENT, rel);
          if (f.startsWith(CONTENT) && fs.existsSync(f) && fs.statSync(f).isFile()) return send(200, fs.readFileSync(f), MIME[path.extname(f).toLowerCase()] ?? "application/octet-stream");
          return send(404, "{}");
        } catch (e) { return send(500, JSON.stringify({ errors: [{ line: 0, message: String(e) }] })); }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), contentPlugin()],
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
} as any);
