/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pine: {
          950: '#072219',
          900: '#0F3D2E',
          800: '#16523E',
          700: '#1E6B52',
          100: '#E7F3EE',
        },
        crimson: {
          700: '#991B1B',
          600: '#B91C1C',
          500: '#DC2626',
          100: '#FEE2E2',
        },
        gold: {
          600: '#B8891E',
          500: '#D4AF37',
          400: '#E5C158',
          100: '#FEF6DC',
        },
        ivory: {
          50: '#FFFDF9',
          100: '#FAF6EE',
          200: '#F1E8D8',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
