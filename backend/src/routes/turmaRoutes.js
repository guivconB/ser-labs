import express from 'express';
import multer from 'multer';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import {
  createTurma,
  deleteTurma,
  importTurmas,
  listMinhasTurmas,
  listTurmas,
  updateTurma,
} from '../controllers/turmaController.js';

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const isCsvMime = [
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'text/plain',
    ].includes(file.mimetype);
    const isCsvExt = /\.csv$/i.test(file.originalname || '');
    if (!isCsvMime && !isCsvExt) {
      const error = new Error('O arquivo deve estar no formato CSV (.csv)');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

function handleCsvUpload(req, res, next) {
  csvUpload.single('arquivo')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'O arquivo CSV deve ter no máximo 2 MB' });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.message === 'Unexpected field') {
      return res.status(400).json({ error: 'Campo de arquivo CSV inválido' });
    }
    return res
      .status(err.status && err.status < 500 ? err.status : 400)
      .json({ error: err.message || 'O arquivo deve estar no formato CSV (.csv)' });
  });
}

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
/**
 * @openapi
 * /turmas/import:
 *   post:
 *     summary: Importar turmas em lote via CSV (Coordenação)
 *     tags: [Turmas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200': { description: Importação processada }
 *       '400': { description: Arquivo ausente, vazio ou malformado }
 */
router.post(
  '/import',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  handleCsvUpload,
  importTurmas,
);
router.put('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), updateTurma);
router.delete('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), deleteTurma);
export default router;
