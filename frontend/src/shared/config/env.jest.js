// Versão de env.js usada nos testes (o Jest não entende import.meta).
// Os testes usam o backend "real" por padrão e mockam as funções de API com jest.mock.
export const env = Object.freeze({
  useMocks: false,
  dev: true,
});
