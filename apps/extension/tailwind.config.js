/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.tsx"
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        mono: ['"Departure Mono"', "monospace"],
      },
    },
  },
  plugins: [],
}
