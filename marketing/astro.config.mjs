import cloudflare from "@astrojs/cloudflare";
import tailwind from "@astrojs/tailwind";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://cadiv.cc",
  output: "static",
  devToolbar: { enabled: false },
  adapter: cloudflare({ imageService: "compile" }),
  integrations: [tailwind()],
});
