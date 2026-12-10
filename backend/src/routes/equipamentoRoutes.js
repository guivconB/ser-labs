import express from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import {
  deleteEquipamento,
  listEquipamentos,
  updateEquipamento,
} from '../controllers/equipamentoController.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Equipamento:
 *       type: object
 *       properties:
 *         id: { type: integer }
 *         laboratorio_id: { type: integer }
 *         bancada_id: { type: integer, nullable: true }
 *         nome: { type: string }
 *         descricao: { type: string, nullable: true }
 *         patrimonio: { type: string, nullable: true }
 *         quantidade: { type: integer, minimum: 1 }
 *         estado: { type: string, enum: [OPERACIONAL, EM_MANUTENCAO, INATIVO] }
 *         atualizado_por: { type: integer, nullable: true }
 *         atualizado_em: { type: string, format: date-time }
 * /equipamentos:
 *   get:
 *     summary: Listar equipamentos da unidade ativa
 *     tags: [Equipamentos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: laboratorio_id
 *         schema: { type: integer }
 *       - in: query
 *         name: estado
 *         schema: { type: string, enum: [OPERACIONAL, EM_MANUTENCAO, INATIVO] }
 *     responses:
 *       '200': { description: Lista de equipamentos }
 *       '401': { description: Não autenticado }
 *       '403': { description: Acesso negado }
 * /equipamentos/{id}:
 *   put:
 *     summary: Atualizar equipamento
 *     tags: [Equipamentos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Equipamento' }
 *     responses:
 *       '200': { description: Equipamento atualizado }
 *       '400': { description: Dados inválidos }
 *       '401': { description: Não autenticado }
 *       '403': { description: Técnico fora da própria área }
 *       '404': { description: Equipamento não encontrado }
 *       '409': { description: Patrimônio duplicado }
 *   delete:
 *     summary: Remover equipamento (ou inativar para INATIVO se houver ocorrências)
 *     tags: [Equipamentos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Equipamento removido ou inativado }
 *       '401': { description: Não autenticado }
 *       '403': { description: Técnico fora da própria área }
 *       '404': { description: Equipamento não encontrado }
 */
router.get(
  '/',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  listEquipamentos,
);
router.put(
  '/:id',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  updateEquipamento,
);
router.delete(
  '/:id',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  deleteEquipamento,
);

export default router;
