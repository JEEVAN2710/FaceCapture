/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        apple: {
          dark: '#000000',
          card: '#161618',
          border: '#2c2c2e',
          accent: '#30d158', // iOS emerald green
          blue: '#0a84ff',
          amber: '#ffd60a',
          red: '#ff453a',
          secondary: '#8e8e93',
          tertiary: '#48484a',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      animation: {
        'pulse-subtle': 'pulse 2.5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow': 'spin 12s linear infinite',
        'flash': 'flash 0.5s ease-out forwards',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        flash: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      boxShadow: {
        'glow-green': '0 0 25px -3px rgba(48, 209, 88, 0.5), 0 0 10px -2px rgba(48, 209, 88, 0.3)',
        'glow-blue': '0 0 25px -3px rgba(10, 132, 255, 0.5), 0 0 10px -2px rgba(10, 132, 255, 0.3)',
        'glow-amber': '0 0 25px -3px rgba(255, 214, 10, 0.5)',
        'glow-red': '0 0 25px -3px rgba(255, 69, 58, 0.5)',
      },
    },
  },
  plugins: [],
}
