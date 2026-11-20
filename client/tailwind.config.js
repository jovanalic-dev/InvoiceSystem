/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js}'],
  theme: {
    extend: {
      colors: {
        ink: '#1a1c19',
        forest: '#386a3f',
        mint: '#bcecc0',
        cream: '#f8faf7'
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'ui-sans-serif', 'sans-serif']
      },
      boxShadow: {
        soft: '0 2px 3px rgba(27, 58, 42, 0.06), 0 8px 24px rgba(27, 58, 42, 0.08)',
        lifted: '0 8px 28px rgba(27, 58, 42, 0.14)'
      }
    }
  },
  plugins: []
}
