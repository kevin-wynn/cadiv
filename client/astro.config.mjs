import react from "@astrojs/react";
import tailwind from "@astrojs/tailwind";
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "server",
  integrations: [react(), tailwind()],
  server: { host: "0.0.0.0" },
  vite: {
    server: {
      proxy: {
        "/api": "http://localhost:4000"
      }
    }
  }
});
