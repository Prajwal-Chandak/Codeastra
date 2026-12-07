import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleExtract } from "./src/server/extract.ts";

/**
 * Server-only dev middleware proxy for /api/extract.
 * Loads GEMINI_API_KEY and GEMINI_MODEL strictly on the Node server side via loadEnv,
 * never injecting them into client `define` or VITE_* variables.
 */
function localExtractDevProxy(serverEnv: Record<string, string>): Plugin {
  return {
    name: "briefready-local-extract-proxy",
    configureServer(server) {
      server.middlewares.use("/api/extract", (req, res, next) => {
        if (req.method !== "POST") {
          next();
          return;
        }
        let raw = "";
        let abortedForSize = false;
        req.on("data", (chunk: Buffer) => {
          if (abortedForSize) return;
          raw += chunk.toString("utf8");
          if (Buffer.byteLength(raw, "utf8") > 32_768) {
            abortedForSize = true;
            res.statusCode = 413;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ fallback: true, reason: "payload_too_large" }));
            req.destroy();
          }
        });
        req.on("end", async () => {
          if (abortedForSize) return;
          try {
            const parsed = JSON.parse(raw || "{}");
            const out = await handleExtract(
              parsed,
              {
                GEMINI_API_KEY: serverEnv.GEMINI_API_KEY || process.env.GEMINI_API_KEY,
                GEMINI_MODEL: serverEnv.GEMINI_MODEL || process.env.GEMINI_MODEL,
              },
              { clientIp: req.socket.remoteAddress ?? "local" }
            );
            res.statusCode = out.status;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(out.payload));
          } catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ fallback: true, reason: "bad_request" }));
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load ALL env vars strictly for server-side proxy usage; Vite still only exposes VITE_* to client
  const serverEnv = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), localExtractDevProxy(serverEnv)],
  };
});
