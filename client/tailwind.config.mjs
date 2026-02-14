/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  theme: {
    extend: {
      colors: {
        midnight: "#090909",
        graphite: "#141414",
        ember: "#ff4d1f",
        glow: "#6ee6ff",
        steel: "#9a9a9a",
        chalk: "#f3f3f3"
      },
      fontFamily: {
        display: ["Chakra Petch", "system-ui", "sans-serif"],
        sans: ["Manrope", "system-ui", "sans-serif"]
      },
      boxShadow: {
        card: "0 14px 40px rgba(0, 0, 0, 0.45)",
        accent: "0 0 0 1px rgba(255, 77, 31, 0.35)",
        focus: "0 0 0 1px rgba(110, 230, 255, 0.32)"
      }
    }
  },
  plugins: []
};
