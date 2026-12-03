/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      screens: {
        xs: '380px',
      },
      colors: {
        violetDeep: 'var(--primary-dark)',
        violetPrimary: 'var(--primary)',
        lavenderSoft: 'var(--primary-soft)',
        lightBg: 'var(--bg)',
        darkBg: 'var(--bg)',
        darkCard: 'var(--surface)',
        goldAccent: 'var(--accent)',
        textLightPrimary: 'var(--text)',
        textLightSecondary: 'var(--muted)',
        textDarkSecondary: 'var(--muted)',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        heading: ['"Poppins"', '"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
