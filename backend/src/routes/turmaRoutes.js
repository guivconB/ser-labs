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
 *     summary: Importar turmas em lote via CSV (Coordenação e Admin)
 *     description: |
 *       Recebe um arquivo CSV no campo `arquivo` (`multipart/form-data`), com até **2 MB** e extensão `.csv` (MIME `text/csv`, `application/csv`, `application/vnd.ms-excel` ou `text/plain`). Aceita delimitador `,` ou `;`, codificação UTF-8 (BOM opcional) e cabeçalhos insensíveis a maiúsculas/minúsculas.
 *
 *       Linhas inválidas são registradas em `erros` sem interromper a importação das demais linhas.
 *
 *       **Colunas obrigatórias:**
 *       - `docente_id` **ou** `docente_email` (identifica um `DOCENTE` vinculado à unidade; quando ambos são informados, `docente_id` prevalece)
 *       - `curso` (texto, até 120 caracteres)
 *       - `turma` (texto, até 60 caracteres)
 *       - `qtd_alunos` (inteiro positivo entre 1 e 65535)
 *
 *       **Colunas opcionais:**
 *       - `disciplina` (até 120 caracteres)
 *       - `periodo` (até 30 caracteres)
 *       - `lider` (até 120 caracteres)
 *       - `turno` (`MANHA`, `TARDE` ou `NOITE`)
 *       - `modalidade` (até 60 caracteres)
 *       - `horario` (até 120 caracteres)
 *       - `dias_semana` (até 60 caracteres)
 *
 *       **Exemplo de CSV:**
 *       ```csv
 *       docente_email,curso,disciplina,periodo,turma,qtd_alunos,turno
 *       docente@serlabs.edu.br,Enfermagem,Anatomia Humana,2026.2,ENF-1A,35,MANHA
 *       ```
 *       (Também é possível informar `docente_id` em vez de `docente_email`.)
 *     tags: [Turmas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [arquivo]
 *             properties:
 *               arquivo:
 *                 type: string
 *                 format: binary
 *                 description: Arquivo CSV (.csv) de até 2 MB com as colunas das turmas.
 *     responses:
 *       '200':
 *         description: Importação processada (erros por linha são retornados na lista `erros`)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [message, criados, erros]
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Importação processada
 *                 criados:
 *                   type: integer
 *                   example: 2
 *                 erros:
 *                   type: array
 *                   items:
 *                     type: object
 *                     required: [linha, motivo]
 *                     properties:
 *                       linha:
 *                         type: integer
 *                         example: 4
 *                       motivo:
 *                         type: string
 *                         example: Docente não encontrado para o e-mail inexistente@serlabs.edu.br
 *             example:
 *               message: Importação processada
 *               criados: 2
 *               erros:
 *                 - linha: 4
 *                   motivo: Docente não encontrado para o e-mail inexistente@serlabs.edu.br
 *       '400':
 *         description: Arquivo ausente, vazio, tipo/extensão inválido, campo inesperado ou CSV malformado/sem linhas de dados
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *             example:
 *               error: Arquivo CSV obrigatório
 *       '401':
 *         description: Não autenticado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       '403':
 *         description: Perfil sem permissão (exclusivo de COORDENACAO e ADMIN) ou troca de senha pendente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       '413':
 *         description: Arquivo excede o limite de 2 MB
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *             example:
 *               error: O arquivo CSV deve ter no máximo 2 MB
 *       '500':
 *         description: Erro interno ao processar a importação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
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
