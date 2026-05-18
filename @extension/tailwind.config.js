/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./**/*.{ts,tsx}"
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
