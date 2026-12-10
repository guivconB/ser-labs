// Único lugar que lê import.meta.env (no Jest este arquivo é trocado por env.jest.js).
export const env = Object.freeze({
  dev: Boolean(import.meta.env.DEV),
  tutoriaisAtivos: import.meta.env.VITE_TUTORIAIS_ATIVOS !== 'false',
});
