import { ApiError } from './http.js';

const DEFAULT_DELAY_MS = 400;

// Simula uma chamada ao backend: espera um pouco e devolve uma cópia dos dados,
// para que as telas mostrem o estado de carregamento como mostrariam na vida real.
export function mockResponse(data, { delay = DEFAULT_DELAY_MS } = {}) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(JSON.parse(JSON.stringify(data))), delay);
  });
}

// Simula um erro do backend com o mesmo formato de ApiError
export function mockError(message, status, { delay = DEFAULT_DELAY_MS } = {}) {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new ApiError(message, status)), delay);
  });
}
