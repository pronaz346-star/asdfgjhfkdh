import app from "./app.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Vite middleware for development
const setupVite = async () => {
  if (process.env.NODE_ENV !== "production") {
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
      console.log("Vite middleware loaded");
    } catch (e) {
      console.error("Failed to load Vite:", e);
    }
  } else {
    // In production, we assume Vercel handles static files via vercel.json
    // But we keep this as a fallback
    const distPath = path.join(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(app.static(distPath)); // Express has static method on itself too, but better to import express
      // Let's use express.static by importing express again, wait, we don't have to if we just do standard static.
      // Actually, since this is prod fallback, we'll just import express.
    }
  }
};

// Start dev server
if (process.env.NODE_ENV !== "production") {
  setupVite();

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
} else {
  // If run in production as a standalone process (not Vercel)
  import("express").then(({ default: express }) => {
    const distPath = path.join(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        const indexPath = path.join(distPath, "index.html");
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(404).send("Not Found");
        }
      });
    }

    // Only listen if VERCEL env variable is not set
    if (!process.env.VERCEL) {
      const PORT = process.env.PORT || 3000;
      app.listen(PORT, () => {
        console.log(`Production server running on port ${PORT}`);
      });
    }
  });
}
