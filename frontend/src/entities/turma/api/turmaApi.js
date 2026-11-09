import { mockResponse } from '@/shared/api';
import { MOCK_TURMAS } from './turmas.mock.js';

// GET /api/turmas (provisório enquanto Q-W2 não é definida no backend)
export function getMinhasTurmas() {
  return mockResponse(MOCK_TURMAS);
}
