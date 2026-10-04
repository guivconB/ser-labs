/** @type {import('jest').Config} */
export default {
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.polyfills.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    // Alias "@/..." -> "src/..." (padrão usado no ONBOARDING para imports entre camadas FSD)
    '^@/(.*)$': '<rootDir>/src/$1',
    // Estilos e arquivos estáticos não precisam ser processados nos testes
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(png|jpe?g|gif|webp|svg|ico)$': '<rootDir>/test/__mocks__/fileMock.js',
  },
  testMatch: ['<rootDir>/src/**/*.test.{js,jsx}'],
  collectCoverageFrom: ['src/**/*.{js,jsx}', '!src/main.jsx'],
};
