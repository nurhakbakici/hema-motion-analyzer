/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          900: "#0d1b2a",
          800: "#1b2838",
          700: "#2a3f5f",
          500: "#4a7fb5",
          400: "#6fa3d3",
          300: "#9ec4e8",
        },
        accent: {
          500: "#c9a84c",
          400: "#e0c070",
          300: "#f0d898",
        },
      },
      fontFamily: {
        display: ["'Cinzel'", "serif"],
        body: ["'Inter'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
