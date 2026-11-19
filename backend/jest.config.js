// Configuração do Jest para o backend (ES Modules nativo).
//
// O backend é "type": "module" e roda sem transpilação em produção. Os testes
// seguem a mesma regra: `transform: {}` desliga o Babel e o Jest executa o
// código ESM real via `node --experimental-vm-modules` (veja os scripts no
// package.json). Assim o que é testado é exatamente o que vai para produção.
//
// Dois projetos:
//   unit        -> tests/unit e tests/api. Rápidos, sem banco (a camada de dados é mockada).
//                  É o que roda no `npm test`, no pre-commit e no `npm run verify`.
//   integration -> tests/integration. Rodam contra um MySQL real e descartável
//                  (serviço `db-test` do docker-compose). `npm run test:integration`.

/** @type {import('jest').Config} */
const shared = {
  testEnvironment: 'node',
  transform: {},
  setupFiles: ['<rootDir>/tests/setup/env.js'],
  // Cada teste começa com mocks zerados: nada vaza de um teste para o outro.
  resetMocks: true,
  restoreMocks: true,
};

/** @type {import('jest').Config} */
export default {
  projects: [
    {
      ...shared,
      displayName: 'unit',
      testMatch: ['<rootDir>/tests/unit/**/*.test.js', '<rootDir>/tests/api/**/*.test.js'],
    },
    {
      ...shared,
      displayName: 'integration',
      testMatch: ['<rootDir>/tests/integration/**/*.test.js'],
      globalSetup: '<rootDir>/tests/integration/globalSetup.js',
    },
  ],
  // Opções de cobertura são globais no Jest (não valem dentro de `projects`).
  // src/scripts fica de fora: são comandos de terminal, cobertos pelo teste de integração.
  collectCoverageFrom: ['src/**/*.js', '!src/server.js', '!src/scripts/**'],
  //   ./src/        -> o backend todo somado (o mesmo patamar de antes).
  //   ./src/**/*.js -> piso para cada arquivo: um arquivo novo sem teste não se esconde na média.
  coverageThreshold: {
    './src/': { statements: 90, branches: 85, functions: 90, lines: 90 },
    './src/**/*.js': { statements: 80, branches: 50, functions: 80, lines: 80 },
  },
};
