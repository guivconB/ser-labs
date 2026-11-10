import * as areaService from '../services/areaServices.js';

export async function listAreas(req, res) {
  const areas = await areaService.getAreas();

  return res.status(200).json({
    message: 'Lista de áreas retornada com sucesso',
    data: areas,
  });
}
