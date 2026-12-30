/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#0a192f',
          900: '#0f2342',
          800: '#1b3b6f',
          700: '#244d8f',
          100: '#e6edf7',
          50: '#f3f6fb',
        },
        teal: {
          800: '#0f5c57',
          700: '#0f766e',
          600: '#0d9488',
          500: '#14b8a6',
          100: '#ccfbf1',
          50: '#f0fdfa',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '"Segoe UI"', '"Noto Sans Devanagari"', '"Nirmala UI"', 'system-ui', 'sans-serif'],
        hindi: ['"Noto Sans Devanagari"', '"Nirmala UI"', '"Mangal"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
