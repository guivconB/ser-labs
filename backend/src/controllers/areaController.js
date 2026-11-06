import * as areaService from '../services/areaServices.js';

export async function listAreas(req, res) {
  try {
    const areas = await areaService.getAreas();

    return res.status(200).json({
      message: 'Lista de áreas retornada com sucesso',
      data: areas,
    });
  } catch (error) {
    console.error('Não foi possível listar as áreas', error);
    return res.status(500).json({ error: 'Não foi possível listar as áreas' });
  }
}
