import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleExtract } from "./api/extract.ts";

function localExtractDevProxy(): Plugin {
  return {
    name: "briefready-local-extract-proxy",
    configureServer(server) {
      server.middlewares.use("/api/extract", (req, res, next) => {
        if (req.method !== "POST") {
          next();
          return;
        }
        let raw = "";
        req.on("data", (chunk: Buffer) => {
          raw += chunk.toString("utf8");
          if (raw.length > 32_768) {
            res.statusCode = 413;
            res.end(JSON.stringify({ fallback: true, reason: "payload_too_large" }));
          }
        });
        req.on("end", async () => {
          try {
            const parsed = JSON.parse(raw || "{}");
            const out = await handleExtract(
              parsed,
              {
                GEMINI_API_KEY: process.env.GEMINI_API_KEY,
                GEMINI_MODEL: process.env.GEMINI_MODEL,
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

export default defineConfig({
  plugins: [react(), localExtractDevProxy()],
});
