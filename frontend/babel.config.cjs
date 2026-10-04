// Usado apenas pelo Jest (o Vite tem seu próprio pipeline de build).
// Extensão .cjs porque o package.json do frontend é "type": "module".
module.exports = {
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' } }],
    ['@babel/preset-react', { runtime: 'automatic' }],
  ],
};
