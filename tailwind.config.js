module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { ink: '#06050d', panel: '#0e0c1d', edge: '#231c48', neon: '#8b3dff', indigo2: '#4f3cff', mute: '#8f89b8' },
    boxShadow: { glow: '0 0 28px rgba(139,61,255,.55)' }
  } }
}
