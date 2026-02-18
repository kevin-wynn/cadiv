import node from "@astrojs/node";
import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [react(), tailwind()],
  security: { checkOrigin: false },
  server: { host: "0.0.0.0" },
  vite: {
    optimizeDeps: {
      include: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "react-dom/client"]
    },
    server: {
      proxy: {
        "/api": "http://localhost:4000"
      }
    }
  }
});
