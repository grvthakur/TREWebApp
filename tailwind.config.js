/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // UX-10: Aligned legacy navy aliases with active neutral dark slate palette
        navy: {
          950: '#090e1a',
          900: '#111827',
          800: '#182235',
          700: '#263044',
          100: '#e2e8f0',
          50: '#f8fafc',
        },
        teal: {
          800: '#115e59',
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
