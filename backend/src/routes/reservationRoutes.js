import express from 'express';
import {
  approveReservation,
  cancelReservation,
  createReservation,
  getReservation,
  getReservationByCodigo,
  listMine,
  listReservations,
  downloadPap,
  rejectReservation,
} from '../controllers/reservationController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import multer from 'multer';

const papUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.mimetype)) {
      const error = new Error('File type not allowed');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

const router = express.Router();

/**
 * @openapi
 * /reservations/mine:
 *   get:
 *     summary: Reservas do docente autenticado
 *     tags: [Reservas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: periodo
 *         schema: { type: string, enum: [proximas, historico], default: proximas }
 *     responses:
 *       '200':
 *         description: Uma linha por bloco reservado do docente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: integer, description: 'ID da reserva' }
 *                       codigo: { type: string, example: 'SAU-2026-00042' }
 *                       status: { type: string, enum: [PENDENTE, APROVADA, REJEITADA, CANCELADA] }
 *                       docente_id: { type: integer }
 *                       turma_id: { type: integer, nullable: true }
 *                       curso: { type: string, nullable: true }
 *                       disciplina: { type: string, nullable: true }
 *                       qtd_alunos: { type: integer, description: 'Qtd total de alunos da reserva' }
 *                       observacao: { type: string, nullable: true }
 *                       bloco_id: { type: integer, description: 'ID do bloco de reserva' }
 *                       data: { type: string, format: date }
 *                       hora_inicio: { type: string, example: '13:00' }
 *                       hora_fim: { type: string, example: '14:40' }
 *                       grupo: { type: integer }
 *                       bloco_qtd_alunos: { type: integer, description: 'Qtd de alunos do bloco' }
 *                       laboratorio_id: { type: integer }
 *                       laboratorio_nome: { type: string }
 *                       area_id: { type: integer }
 *                       area: { type: string, enum: [SAUDE, TI] }
 *                       area_nome: { type: string }
 *                       docente_nome: { type: string }
 *                       pap_codigo: { type: string, nullable: true }
 *                       situacao_aula: { type: string, enum: [NAO_INICIADA, EM_ANDAMENTO, FINALIZADA], example: 'NAO_INICIADA' }
 *                       iniciado_em: { type: string, nullable: true, example: '2026-11-12 14:30:00' }
 *                       encerrado_em: { type: string, nullable: true, example: '2026-11-12 16:10:00' }
 */

/**
 * @openapi
 * components:
 *   schemas:
 *     Reserva:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         codigo:
 *           type: string
 *           example: SAU-2026-00042
 *         docente_id:
 *           type: integer
 *         laboratorio_id:
 *           type: integer
 *         turma_id:
 *           type: integer
 *           nullable: true
 *         area:
 *           type: string
 *           enum: [SAUDE, TI]
 *           description: Código da área associada ao laboratório da reserva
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
 *         observacao:
 *           type: string
 *           nullable: true
 *         criado_em:
 *           type: string
 *           format: date-time
 *         laboratorio_nome:
 *           type: string
 *         docente_nome:
 *           type: string
 *         horarios:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               bloco_id: { type: integer, example: 101 }
 *               data: { type: string, format: date }
 *               hora_inicio: { type: string }
 *               hora_fim: { type: string }
 *               grupo: { type: integer }
 *               qtd_alunos: { type: integer }
 *               situacao_aula: { type: string, enum: [NAO_INICIADA, EM_ANDAMENTO, FINALIZADA], example: 'NAO_INICIADA' }
 *               iniciado_em: { type: string, nullable: true }
 *               encerrado_em: { type: string, nullable: true }
 *         pap:
 *           type: object
 *           nullable: true
 *           properties:
 *             codigo: { type: string, nullable: true }
 *             nome_arquivo: { type: string, nullable: true }
 *             mime_type: { type: string, nullable: true }
 */

/**
 * @openapi
 * /reservations:
 *   post:
 *     summary: Criar reserva
 *     description: Cria a solicitação com status PENDENTE. Reservas pendentes e aprovadas ocupam o horário; curso e quantidade são obrigatórios para todas as áreas, disciplina é obrigatória para Saúde e o anexo do PAP é opcional.
 *     tags:
 *       - Reservas
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [laboratorio_id, curso, qtd_alunos, horarios]
 *             properties:
 *               laboratorio_id:
 *                 type: integer
 *               turma_id:
 *                 type: integer
 *                 nullable: true
 *                 description: ID da turma do docente; quando informado, preenche turma, curso, disciplina e qtd_alunos automaticamente se omitidos
 *               turma:
 *                 type: string
 *                 maxLength: 60
 *                 description: Nome ou código da turma (obrigatório ou preenchido pela turma_id quando informada)
 *               curso:
 *                 type: string
 *               disciplina:
 *                 type: string
 *               qtd_alunos:
 *                 type: integer
 *               observacao:
 *                 type: string
 *               pap:
 *                 type: object
 *                 properties:
 *                   codigo:
 *                     type: string
 *                     maxLength: 30
 *                   descricao:
 *                     type: string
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
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [laboratorio_id, horarios]
 *             properties:
 *               laboratorio_id: { type: integer }
 *               turma_id: { type: integer, nullable: true }
 *               turma: { type: string, maxLength: 60 }
 *               curso: { type: string }
 *               disciplina: { type: string }
 *               qtd_alunos: { type: integer }
 *               horarios: { type: string, description: JSON array de horários }
 *               pap_codigo: { type: string }
 *               pap_arquivo: { type: string, format: binary }
 *     responses:
 *       '201':
 *         description: Solicitação criada com status PENDENTE; PENDENTE e APROVADA ocupam o horário
 *       '401':
 *         description: Usuário não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '400':
 *         description: Dados inválidos ou horário fora dos limites permitidos
 *       '404':
 *         description: Laboratório não encontrado
 *       '409':
 *         description: Laboratório inativo ou conflito de horário considerando o buffer
 *       '413':
 *         description: Arquivo PAP maior que 5 MB
 *   get:
 *     summary: Listar reservas (Técnico ou Coordenação)
 *     tags:
 *       - Reservas
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [PENDENTE, APROVADA, REJEITADA, CANCELADA] }
 *       - in: query
 *         name: area
 *         schema: { type: string, enum: [SAUDE, TI] }
 *       - in: query
 *         name: laboratorio_id
 *         schema: { type: integer, minimum: 1 }
 *       - in: query
 *         name: data
 *         schema: { type: string, format: date }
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
router.post(
  '/',
  authMiddleware,
  roleMiddleware('DOCENTE', 'TECNICO', 'COORDENACAO'),
  papUpload.single('pap_arquivo'),
  createReservation,
);
router.get(
  '/',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  listReservations,
);
router.get('/mine', authMiddleware, roleMiddleware('DOCENTE'), listMine);

/**
 * @openapi
 * /reservations/codigo/{codigo}:
 *   parameters:
 *     - in: path
 *       name: codigo
 *       required: true
 *       schema:
 *         type: string
 *         example: SAU-2026-00042
 *   get:
 *     summary: Buscar reserva por código
 *     description: Busca uma reserva pelo código legível (case-insensitive). Docente só pode visualizar as próprias reservas; Técnico apenas as da sua área; Coordenação visualiza todas.
 *     tags:
 *       - Reservas
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Reserva encontrada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string }
 *                 data:
 *                   $ref: '#/components/schemas/Reserva'
 *       '400':
 *         description: Código da reserva inválido
 *       '401':
 *         description: Usuário não autenticado
 *       '403':
 *         description: Sem permissão para visualizar esta reserva ou área
 *       '404':
 *         description: Reserva não encontrada
 */
router.get('/codigo/:codigo', authMiddleware, getReservationByCodigo);

router.get('/:id/pap', authMiddleware, downloadPap);

/**
 * @openapi
 * /reservations/{id}/pap:
 *   get:
 *     summary: Baixar o arquivo PAP
 *     tags: [Reservas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Arquivo PAP }
 *       '400': { description: ID inválido }
 *       '401': { description: Usuário não autenticado }
 *       '403': { description: Sem autorização para a reserva ou área }
 *       '404': { description: PAP não encontrado }
 */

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
 *       '401':
 *         description: Usuário não autenticado
 *       '403':
 *         description: Somente o docente responsável, Técnico ou Coordenação pode visualizar
 *       '400':
 *         description: ID inválido
 *       '404':
 *         description: Reserva não encontrada
 */
router.get('/:id', authMiddleware, getReservation);

/**
 * @openapi
 * /reservations/{id}/approve:
 *   patch:
 *     summary: Aprovar uma solicitação de reserva
 *     description: Somente Técnico ou Coordenação. Revalida conflitos e buffer; se aprovada, ativa os blocos para ocupar o horário.
 *     tags:
 *       - Reservas
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               justificativa:
 *                 type: string
 *                 maxLength: 2000
 *     responses:
 *       '200':
 *         description: Reserva aprovada; os blocos passam a ocupar o horário
 *       '400':
 *         description: ID ou justificativa inválidos
 *       '401':
 *         description: Usuário não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Reserva não encontrada
 *       '409':
 *         description: Reserva não está pendente, laboratório inativo ou horário conflita com reserva aprovada
 */
router.patch(
  '/:id/approve',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO'),
  approveReservation,
);

/**
 * @openapi
 * /reservations/{id}/reject:
 *   patch:
 *     summary: Rejeitar uma solicitação de reserva
 *     description: Somente Técnico ou Coordenação. A reserva permanece registrada sem ocupar o horário; decisão e justificativa são auditadas.
 *     tags:
 *       - Reservas
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - justificativa
 *             properties:
 *               justificativa:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 2000
 *     responses:
 *       '200':
 *         description: Reserva rejeitada e decisão registrada
 *       '400':
 *         description: ID ou justificativa inválidos
 *       '401':
 *         description: Usuário não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Reserva não encontrada
 *       '409':
 *         description: Reserva não está pendente ou laboratório inativo
 */
router.patch(
  '/:id/reject',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO'),
  rejectReservation,
);

/**
 * @openapi
 * /reservations/{id}/cancel:
 *   patch:
 *     summary: Cancelar reserva
 *     description: O dono da reserva, um Técnico ou a Coordenação podem cancelar. A reserva permanece registrada e seus blocos são desativados.
 *     tags:
 *       - Reservas
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       '200':
 *         description: Reserva cancelada
 *       '400':
 *         description: ID inválido
 *       '403':
 *         description: Usuário não é dono da reserva nem possui perfil autorizado
 *       '404':
 *         description: Reserva não encontrada
 *       '409':
 *         description: Reserva já cancelada ou rejeitada
 */
router.patch(
  '/:id/cancel',
  authMiddleware,
  roleMiddleware('DOCENTE', 'TECNICO', 'COORDENACAO'),
  cancelReservation,
);

export default router;
