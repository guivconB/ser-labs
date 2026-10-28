import * as areaModel from '../models/areaModel.js';

export async function getAreas() {
  return await areaModel.findAll();
}
