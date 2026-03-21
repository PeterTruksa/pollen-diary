/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        pollen: {
          none: '#10b981',
          low: '#84cc16',
          moderate: '#f59e0b',
          high: '#ef4444',
          very_high: '#7c2d12',
        },
      },
    },
  },
  plugins: [],
};
