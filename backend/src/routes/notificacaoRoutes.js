import express from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import {
  listNotificacoes,
  marcarNotificacaoLida,
  marcarTodasNotificacoesLidas,
} from '../controllers/notificacaoController.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Notificacao:
 *       type: object
 *       properties:
 *         id: { type: integer }
 *         usuario_id: { type: integer }
 *         unidade_id: { type: integer, nullable: true }
 *         tipo: { type: string }
 *         titulo: { type: string }
 *         mensagem: { type: string }
 *         link: { type: string, nullable: true }
 *         lida: { type: boolean }
 *         lida_em: { type: string, format: date-time, nullable: true }
 *         criado_em: { type: string, format: date-time }
 * /notificacoes:
 *   get:
 *     summary: Listar notificações do usuário autenticado na unidade ativa
 *     tags: [Notificações]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 30 }
 *     responses:
 *       '200':
 *         description: Lista de notificações e contagem de não lidas
 * /notificacoes/marcar-todas-lidas:
 *   patch:
 *     summary: Marcar todas as notificações do usuário como lidas
 *     tags: [Notificações]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Quantidade de notificações atualizadas
 * /notificacoes/{id}:
 *   patch:
 *     summary: Marcar uma notificação do próprio usuário como lida
 *     tags: [Notificações]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Notificação marcada como lida }
 *       '400': { description: ID inválido }
 *       '404': { description: Notificação não encontrada }
 */
router.get('/', authMiddleware, listNotificacoes);
router.patch('/marcar-todas-lidas', authMiddleware, marcarTodasNotificacoesLidas);
router.patch('/:id', authMiddleware, marcarNotificacaoLida);

export default router;
