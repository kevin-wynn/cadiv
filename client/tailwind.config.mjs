/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  theme: {
    extend: {
      colors: {
        midnight: "#101410",
        graphite: "#1b211c",
        ember: "#ff6537",
        glow: "#b6dace",
        steel: "#bbc3b9",
        chalk: "#f6f3e7"
      },
      fontFamily: {
        display: ["Manrope", "system-ui", "sans-serif"],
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
