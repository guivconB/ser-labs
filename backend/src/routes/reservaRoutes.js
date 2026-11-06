import express from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import {
  createReservation,
  decide,
  listMine,
  listPending,
} from '../controllers/reservaController.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     SolicitarReserva:
 *       type: object
 *       required: [laboratorio_id, datas, hora_inicio, hora_fim]
 *       properties:
 *         laboratorio_id: { type: integer }
 *         datas: { type: array, maxItems: 10, items: { type: string, format: date } }
 *         hora_inicio: { type: string, example: '09:00' }
 *         hora_fim: { type: string, example: '09:50' }
 *         curso: { type: string }
 *         disciplina: { type: string }
 *         qtd_alunos: { type: integer, description: Obrigatório para Saúde }
 *         pap_codigo: { type: string, description: Obrigatório para Saúde }
 *         observacao: { type: string }
 */

/**
 * @openapi
 * /reservas:
 *   post:
 *     summary: Solicitar reserva (Docente)
 *     tags: [Reservas]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/SolicitarReserva' }
 *     responses:
 *       '201': { description: Solicitação criada e aguardando análise }
 *       '400': { description: Dados inválidos ou regra de antecedência violada }
 *       '401': { description: Não autenticado }
 *       '403': { description: Perfil sem permissão }
 *       '409': { description: Horário indisponível }
 * /reservas/mine:
 *   get:
 *     summary: Consultar as próprias solicitações (Docente)
 *     tags: [Reservas]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: periodo, schema: { type: string, enum: [proximas, historico] } }
 *     responses:
 *       '200': { description: Reservas do docente autenticado }
 *       '403': { description: Perfil sem permissão }
 */
router.post('/', authMiddleware, roleMiddleware('DOCENTE'), createReservation);
router.get('/mine', authMiddleware, roleMiddleware('DOCENTE'), listMine);

/**
 * @openapi
 * /reservas/pendentes:
 *   get:
 *     summary: Listar solicitações pendentes (Técnico ou Coordenação)
 *     tags: [Reservas]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Solicitações aguardando decisão }
 * /reservas/{id}/decisao:
 *   post:
 *     summary: Aprovar ou rejeitar uma solicitação
 *     tags: [Reservas]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [decisao, justificativa]
 *             properties:
 *               decisao: { type: string, enum: [APROVADA, REJEITADA] }
 *               justificativa: { type: string, minLength: 1, maxLength: 2000 }
 *     responses:
 *       '200': { description: Decisão registrada }
 *       '403': { description: Perfil sem permissão }
 *       '404': { description: Solicitação não encontrada ou já analisada }
 */
router.get('/pendentes', authMiddleware, roleMiddleware('TECNICO', 'COORDENACAO'), listPending);
router.post('/:id/decisao', authMiddleware, roleMiddleware('TECNICO', 'COORDENACAO'), decide);

export default router;
