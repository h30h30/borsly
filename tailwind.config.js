/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        bg: '#090D16',
        surface: '#111827',
        surfaceAlt: '#161F31',
        borderSubtle: '#1F2A3E',
        solGreen: '#14F195',
        solPurple: '#9945FF',
        cgGreen: '#8DC63F',
      },
    },
  },
  plugins: [],
};
