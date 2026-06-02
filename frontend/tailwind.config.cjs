module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0f172a',
        slate: '#1e293b',
        accent: '#f97316',
        aqua: '#14b8a6'
      },
      boxShadow: {
        glow: '0 20px 80px rgba(15, 23, 42, 0.22)'
      }
    }
  },
  plugins: []
};