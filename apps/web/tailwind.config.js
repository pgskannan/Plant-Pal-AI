/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#1B3A4B",
        brand: "#2C5F7C",
        leaf: "#1F7A5C",
        rust: "#B5541A",
        stone: "#5C5F66",
        mist: "#F2F5F7"
      }
    }
  },
  plugins: []
};
