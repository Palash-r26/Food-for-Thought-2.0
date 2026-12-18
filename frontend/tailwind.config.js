/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: "#FC8019",
        ink: "#282C3F",
      },
    },
  },
  plugins: [],
};
