/* global process */
// Versão de env.js usada nos testes (o Jest não entende import.meta).
// Permite alternar mocks via VITE_USE_MOCKS=false ou jest.mock.
export const env = {
  useMocks: process.env.VITE_USE_MOCKS === 'false' ? false : true,
  dev: true,
};
