import express from 'express';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import {
  createTurma,
  deleteTurma,
  listMinhasTurmas,
  listTurmas,
  updateTurma,
} from '../controllers/turmaController.js';

const router = express.Router();
/**
 * @openapi
 * components:
 *   schemas:
 *     Turma:
 *       type: object
 *       properties:
 *         id: { type: integer }
 *         docente_id: { type: integer }
 *         curso: { type: string }
 *         disciplina: { type: string, nullable: true }
 *         periodo: { type: string, nullable: true }
 *         turma: { type: string }
 *         qtd_alunos: { type: integer }
 *         turno: { type: string, enum: [MANHA, TARDE, NOITE], nullable: true }
 *         ativo: { type: boolean }
 * /turmas/minhas:
 *   get:
 *     summary: Turmas do docente autenticado
 *     tags: [Turmas]
 *     responses:
 *       '200': { description: Lista de turmas ativas }
 */
/**
 * @openapi
 * /turmas:
 *   post:
 *     summary: Cadastrar turma
 *     tags: [Turmas]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Turma' }
 *     responses:
 *       '201': { description: Turma criada }
 *       '400': { description: Dados inválidos ou docente inexistente }
 * /turmas/{id}:
 *   put:
 *     summary: Atualizar turma
 *     tags: [Turmas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Turma atualizada }
 *       '400': { description: Dados inválidos ou docente inexistente }
 *       '404': { description: Turma não encontrada }
 *   delete:
 *     summary: Desativar turma
 *     tags: [Turmas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Turma desativada }
 *       '404': { description: Turma não encontrada }
 */
router.get(
  '/minhas',
  authMiddleware,
  roleMiddleware('DOCENTE', 'TECNICO', 'COORDENACAO'),
  listMinhasTurmas,
);
router.get('/', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), listTurmas);
router.post('/', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), createTurma);
router.put('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), updateTurma);
router.delete('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), deleteTurma);
export default router;
