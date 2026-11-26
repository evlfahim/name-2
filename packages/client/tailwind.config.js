export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        hand: ['"Patrick Hand"', '"Comic Sans MS"', 'cursive'],
        display: ['"Caveat"', '"Patrick Hand"', 'cursive']
      },
      boxShadow: {
        sketch: '3px 4px 0 rgba(28,25,23,0.9)',
        sketchSm: '2px 2px 0 rgba(28,25,23,0.9)'
      }
    }
  },
  plugins: []
};
