import { get, mockResponse } from '@/shared/api';
import { env } from '@/shared/config/env.js';
import { MOCK_AREAS } from './areas.mock.js';

// GET /api/areas
export async function getAreas() {
  if (env.useMocks) {
    return mockResponse(MOCK_AREAS);
  }
  const response = await get('/api/areas');
  return response?.data ?? response;
}
