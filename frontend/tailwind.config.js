/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'serif'],
      },
      colors: {
        sage: {
          50: '#f2f5f2',
          100: '#e0ebe0',
          200: '#c1d5c1',
          300: '#97b897',
          400: '#6e9a6e',
          500: '#5a7a5a',
          600: '#496349',
          700: '#3b503b',
          800: '#2e3f2e',
          900: '#1f2b1f',
          950: '#131c13',
        },
        pollen: {
          none: '#5a7a5a',
          low: '#84cc16',
          moderate: '#eab308',
          high: '#d4603a',
          very_high: '#8b3a2a',
        },
      },
    },
  },
  plugins: [],
};
