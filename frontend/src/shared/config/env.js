// Único lugar que lê import.meta.env (no Jest este arquivo é trocado por env.jest.js).
// Dados mockados ficam ligados por padrão; use VITE_USE_MOCKS=false para usar o backend real.
export const env = Object.freeze({
  useMocks: import.meta.env.VITE_USE_MOCKS !== 'false',
  dev: Boolean(import.meta.env.DEV),
});
