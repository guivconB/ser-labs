import express from 'express';
import {
  createReservation,
  deleteReservation,
  getReservation,
  listReservations,
} from '../controllers/reservationController.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Reserva:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         docente_id:
 *           type: integer
 *         laboratorio_id:
 *           type: integer
 *         status:
 *           type: string
 *           enum: [PENDENTE, APROVADA, REJEITADA, CANCELADA]
 *         curso:
 *           type: string
 *           nullable: true
 *         disciplina:
 *           type: string
 *           nullable: true
 *         qtd_alunos:
 *           type: integer
 *           nullable: true
 *         observacao:
 *           type: string
 *           nullable: true
 *         criado_em:
 *           type: string
 *           format: date-time
 */

/**
 * @openapi
 * /reservations:
 *   post:
 *     summary: Criar reserva
 *     tags:
 *       - Reservas
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [docente_id, laboratorio_id, curso, disciplina, qtd_alunos, horarios]
 *             properties:
 *               docente_id:
 *                 type: integer
 *               laboratorio_id:
 *                 type: integer
 *               curso:
 *                 type: string
 *               disciplina:
 *                 type: string
 *               qtd_alunos:
 *                 type: integer
 *               observacao:
 *                 type: string
 *               criado_em:
 *                 type: string
 *                 format: date-time
 *               horarios:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [data, hora_inicio, hora_fim]
 *                   properties:
 *                     data:
 *                       type: string
 *                       format: date
 *                     hora_inicio:
 *                       type: string
 *                       example: '09:00'
 *                     hora_fim:
 *                       type: string
 *                       example: '10:00'
 *                     grupo:
 *                       type: integer
 *                       default: 1
 *                     qtd_alunos:
 *                       type: integer
 *     responses:
 *       '201':
 *         description: Reserva criada
 *       '400':
 *         description: Dados inválidos, docente/laboratório inexistente, ou horário com menos de 72h de antecedência
 *       '409':
 *         description: Conflito com outra reserva
 *   get:
 *     summary: Listar reservas
 *     tags:
 *       - Reservas
 *     responses:
 *       '200':
 *         description: Lista de reservas
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Reserva'
 */
router.post('/', createReservation);
router.get('/', listReservations);

/**
 * @openapi
 * /reservations/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema:
 *         type: integer
 *   get:
 *     summary: Buscar reserva por id
 *     tags:
 *       - Reservas
 *     responses:
 *       '200':
 *         description: Reserva encontrada
 *       '400':
 *         description: ID inválido
 *       '404':
 *         description: Reserva não encontrada
 *   delete:
 *     summary: Excluir reserva
 *     tags:
 *       - Reservas
 *     responses:
 *       '200':
 *         description: Reserva excluída
 *       '400':
 *         description: ID inválido
 *       '404':
 *         description: Reserva não encontrada
 *       '409':
 *         description: A reserva possui registros vinculados e não pode ser excluída
 */
router.get('/:id', getReservation);
router.delete('/:id', deleteReservation);

router.post('/reservation', createReservation);

export default router;
