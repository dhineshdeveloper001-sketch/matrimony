/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        violetDeep: '#35204F',
        violetPrimary: '#7543A6',
        lavenderSoft: '#EEE5F8',
        lightBg: '#FBF9FE',
        darkBg: '#17111F',
        darkCard: '#241B30',
        goldAccent: '#D6B36A',
        textLightPrimary: '#292134',
        textLightSecondary: '#655A70',
        textDarkSecondary: '#D0C6DA',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        heading: ['"Poppins"', '"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
