import express from 'express';
import { iniciar, finalizar } from '../controllers/reservaBlocoController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /reserva-blocos/{id}/inicio:
 *   post:
 *     summary: Iniciar aula em um bloco de reserva
 *     description: Permite que qualquer usuário autenticado (Docente, Técnico ou Coordenação) inicie a aula agendada para hoje em uma reserva aprovada.
 *     tags:
 *       - Aulas
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID do bloco de reserva (bloco_id)
 *     responses:
 *       '200':
 *         description: Aula iniciada com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Aula iniciada com sucesso' }
 *                 data:
 *                   type: object
 *                   properties:
 *                     bloco_id: { type: integer, example: 101 }
 *                     reserva_id: { type: integer, example: 12 }
 *                     situacao_aula: { type: string, example: 'EM_ANDAMENTO' }
 *                     iniciado_em: { type: string, example: '2026-11-12 14:30:00' }
 *       '400':
 *         description: ID do bloco inválido
 *       '401':
 *         description: Não autenticado
 *       '404':
 *         description: Bloco de reserva não encontrado
 *       '409':
 *         description: Reserva não aprovada, fora da data de hoje ou aula já iniciada
 */
router.post('/:id/inicio', authMiddleware, iniciar);

/**
 * @openapi
 * /reserva-blocos/{id}/fim:
 *   post:
 *     summary: Finalizar aula em um bloco de reserva
 *     description: Permite que qualquer usuário autenticado finalize uma aula previamente iniciada.
 *     tags:
 *       - Aulas
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID do bloco de reserva (bloco_id)
 *     responses:
 *       '200':
 *         description: Aula finalizada com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Aula finalizada com sucesso' }
 *                 data:
 *                   type: object
 *                   properties:
 *                     bloco_id: { type: integer, example: 101 }
 *                     reserva_id: { type: integer, example: 12 }
 *                     situacao_aula: { type: string, example: 'FINALIZADA' }
 *                     encerrado_em: { type: string, example: '2026-11-12 16:10:00' }
 *       '400':
 *         description: ID do bloco inválido
 *       '401':
 *         description: Não autenticado
 *       '404':
 *         description: Bloco de reserva não encontrado
 *       '409':
 *         description: Aula não iniciada ou já finalizada
 */
router.post('/:id/fim', authMiddleware, finalizar);

export default router;
