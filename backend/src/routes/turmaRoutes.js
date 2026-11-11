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
 *   put:
 *     summary: Atualizar turma
 *     tags: [Turmas]
 *   delete:
 *     summary: Desativar turma
 *     tags: [Turmas]
 */
router.get('/minhas', authMiddleware, roleMiddleware('DOCENTE'), listMinhasTurmas);
router.get('/', authMiddleware, roleMiddleware('COORDENACAO'), listTurmas);
router.post('/', authMiddleware, roleMiddleware('COORDENACAO'), createTurma);
router.put('/:id', authMiddleware, roleMiddleware('COORDENACAO'), updateTurma);
router.delete('/:id', authMiddleware, roleMiddleware('COORDENACAO'), deleteTurma);
export default router;
