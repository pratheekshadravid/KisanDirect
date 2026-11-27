/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        forest: "#227331",
        leaf: "#1B6B2E",
        harvest: "#D97706",
        cream: "#F8FAFC",
        emerald: {
          50: "#ECFDF5",
          700: "#227331",
          800: "#1B6B2E",
        },
        stone: {
          50: "#F8FAFC",
          200: "#E5E7EB",
          900: "#111827",
        },
        amber: {
          100: "#FEF3C7",
          700: "#D97706",
        },
        red: {
          50: "#FEF2F2",
          600: "#DC2626",
        },
      },
      fontFamily: {
        sans: ["DM Sans", "sans-serif"],
        display: ["Manrope", "sans-serif"],
      },
      boxShadow: {
        card: "0 18px 50px -28px rgba(22, 101, 52, .22)",
      },
    },
  },
  plugins: [],
};
