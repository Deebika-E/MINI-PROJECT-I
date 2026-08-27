/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#effcf8",
          100: "#d8f8ee",
          200: "#b2f1df",
          300: "#7ee3ca",
          400: "#49d1b2",
          500: "#20b99a",
          600: "#15967d",
          700: "#157865",
          800: "#165f51",
          900: "#164f44"
        }
      },
      boxShadow: {
        card: "0 10px 25px rgba(22, 79, 68, 0.08)"
      }
    }
  },
  plugins: []
};
