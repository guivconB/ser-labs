import express from 'express';
import { listOccurrences, occupancyReport } from '../controllers/reservaController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /relatorios/ocupacao:
 *   get:
 *     summary: Consultar reservas por laboratório (Coordenação)
 *     tags: [Relatórios]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Contagem de reservas por situação e laboratório }
 *       '403': { description: Perfil sem permissão }
 */
router.get('/relatorios/ocupacao', authMiddleware, roleMiddleware('COORDENACAO'), occupancyReport);

/**
 * @openapi
 * /ocorrencias:
 *   get:
 *     summary: Acompanhar ocorrências registradas (Técnico ou Coordenação)
 *     tags: [Ocorrências]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Ocorrências existentes com laboratório, bancada e situação }
 *       '403': { description: Perfil sem permissão }
 */
router.get(
  '/ocorrencias',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO'),
  listOccurrences,
);

export default router;
