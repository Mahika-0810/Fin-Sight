/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Dark fintech palette. Names are semantic so the theme can change in one place.
        ink: {
          950: '#070b14',
          900: '#0b1220',
          800: '#111a2e',
          700: '#18233b',
          600: '#22304d',
        },
        accent: {
          DEFAULT: '#4fd1a5', // mint: positive / primary actions
          soft: '#4fd1a533',
        },
        violet: { glow: '#7c6cf0' },
        danger: '#f26b7a',
        warn: '#f5b84b',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 0 0 rgb(255 255 255 / 0.04) inset, 0 8px 24px -12px rgb(0 0 0 / 0.6)',
      },
    },
  },
  plugins: [],
};
