import express from 'express';
import { criar } from '../controllers/feedbackController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /feedbacks:
 *   post:
 *     summary: Registrar avaliação/feedback de um laboratório após aula
 *     description: Permite que qualquer usuário autenticado envie avaliação (nota de 1 a 5 e comentário opcional) para um bloco cuja aula já foi finalizada.
 *     tags:
 *       - Feedbacks
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reserva_bloco_id, nota]
 *             properties:
 *               reserva_bloco_id:
 *                 type: integer
 *                 example: 101
 *               nota:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 5
 *               comentario:
 *                 type: string
 *                 maxLength: 500
 *                 nullable: true
 *                 example: 'Laboratório limpo e equipamentos em perfeito estado.'
 *     responses:
 *       '201':
 *         description: Feedback registrado com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Feedback registrado com sucesso' }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id: { type: integer, example: 1 }
 *                     reserva_bloco_id: { type: integer, example: 101 }
 *                     usuario_id: { type: integer, example: 2 }
 *                     nota: { type: integer, example: 5 }
 *                     comentario: { type: string, nullable: true }
 *                     criado_em: { type: string, format: date-time }
 *       '400':
 *         description: Dados inválidos (nota fora de 1-5, comentário > 500 caracteres, etc.)
 *       '401':
 *         description: Não autenticado
 *       '404':
 *         description: Bloco de reserva não encontrado
 *       '409':
 *         description: Aula ainda não finalizada ou feedback já enviado por este usuário
 */
router.post('/', authMiddleware, criar);

export default router;
