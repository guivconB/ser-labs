import { mockResponse } from '@/shared/api';
import { MOCK_AREAS } from './areas.mock.js';

// GET /api/areas
export function getAreas() {
  return mockResponse(MOCK_AREAS);
}
