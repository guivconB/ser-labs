import { get } from '@/shared/api';

// GET /api/areas
export async function getAreas() {
  const response = await get('/api/areas');
  return response?.data ?? response;
}
