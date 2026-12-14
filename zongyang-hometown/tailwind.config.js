/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#1a1a2e', light: '#2d2d44', muted: '#4a4a5e' },
        cream: { DEFAULT: '#f5f0e8', dark: '#e8e0d0', light: '#faf6ed' },
        jade: { DEFAULT: '#2d6a4f', light: '#52b788', dark: '#1b4332', muted: '#74c69d', faint: '#d8f3dc' },
        gold: { DEFAULT: '#c9a227', light: '#e6c85e', dark: '#a68520', faint: '#fdf3d0' },
        mist: { DEFAULT: '#d4d8d0', light: '#e8ebe5' },
        river: { DEFAULT: '#3a86a8', light: '#6db4d8', dark: '#276281', faint: '#d0eaf5' },
      },
      fontFamily: {
        heading: ['"Noto Serif SC"', '"Source Han Serif SC"', 'STSong', 'serif'],
        body: ['"Noto Sans SC"', '"Source Han Sans SC"', 'PingFang SC', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 4px 24px rgba(26, 26, 46, 0.08)',
        'card-hover': '0 12px 40px rgba(26, 26, 46, 0.14)',
        'glow-jade': '0 0 24px rgba(45, 106, 79, 0.25)',
        'glow-gold': '0 0 20px rgba(201, 162, 39, 0.2)',
        'inner': 'inset 0 2px 8px rgba(26, 26, 46, 0.06)',
      },
      backgroundImage: {
        'ink-wash': 'linear-gradient(180deg, #1a1a2e 0%, #1b4332 35%, #2d6a4f 65%, #52b788 100%)',
        'ink-wash-light': 'linear-gradient(180deg, rgba(26,26,46,0.92) 0%, rgba(27,67,50,0.85) 40%, rgba(45,106,79,0.7) 70%, rgba(82,183,136,0.4) 100%)',
        'parchment': 'linear-gradient(135deg, #faf6ed 0%, #f5f0e8 50%, #e8e0d0 100%)',
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.7s ease-out forwards',
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'float': 'float 6s ease-in-out infinite',
        'pulse-soft': 'pulseSoft 3s ease-in-out infinite',
      },
      keyframes: {
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}
