import express from 'express';
import multer from 'multer';

import {
  createLaboratorio,
  listLaboratorios,
  getLaboratorio,
  updateLaboratorio,
  deleteLaboratorio,
  reactivateLaboratorio,
  getDisponibilidade,
  getStatusAoVivo,
  getDashboard,
  uploadFoto,
  getFoto,
  deleteFoto,
} from '../controllers/laboratorioController.js';

import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';
import {
  createEquipamento,
  listEquipamentosByLaboratorio,
} from '../controllers/equipamentoController.js';

const FOTO_TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

const fotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!FOTO_TIPOS.includes(file.mimetype)) {
      const error = new Error('Tipo de foto não permitido');
      error.code = 'FOTO_TIPO_INVALIDO';
      return callback(error);
    }
    return callback(null, true);
  },
});

// O tipo que o multer informa vem do próprio cliente. Como a PAP, a foto também confere os
// primeiros bytes do arquivo, para não gravar como imagem algo que não é.
function assinaturaDeImagemValida(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
      buffer.subarray(8, 12).toString('latin1') === 'WEBP'
    );
  }
  return false;
}

// O handler central só conhece as mensagens da PAP; aqui os erros do multer viram mensagens da foto.
function receberFoto(req, res, next) {
  fotoUpload.single('foto')(req, res, (error) => {
    if (!error) {
      if (req.file && !assinaturaDeImagemValida(req.file.buffer, req.file.mimetype)) {
        return res.status(400).json({ error: 'A foto deve ser JPG, PNG ou WEBP' });
      }
      return next();
    }
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'A foto deve ter no máximo 5 MB' });
    }
    if (error.code === 'FOTO_TIPO_INVALIDO') {
      return res.status(400).json({ error: 'A foto deve ser JPG, PNG ou WEBP' });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ error: 'Envie a foto no campo "foto"' });
    }
    return next(error);
  });
}

const router = express.Router();

/**
 * @openapi
 * /laboratorios/{id}/disponibilidade:
 *   get:
 *     summary: Disponibilidade de um laboratório
 *     tags: [Laboratórios]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *       - in: query
 *         name: mes
 *         schema: { type: string, example: '2026-11' }
 *       - in: query
 *         name: data
 *         schema: { type: string, format: date }
 *     responses:
 *       '200':
 *         description: >
 *           Com `data`, lista os blocos ocupados do dia (reservas PENDENTE e APROVADA).
 *           Com `mes`, devolve cada dia do mês com o status dos turnos
 *           (LIVRE, QUASE_OCUPADO ou OCUPADO).
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   oneOf:
 *                     - type: array
 *                       description: Modo diário (?data=AAAA-MM-DD)
 *                       items:
 *                         type: object
 *                         properties:
 *                           id: { type: integer }
 *                           reserva_id: { type: integer }
 *                           codigo: { type: string, nullable: true, example: SAU-2026-00042 }
 *                           status: { type: string, enum: [PENDENTE, APROVADA] }
 *                           data: { type: string, format: date, example: '2026-11-20' }
 *                           hora_inicio: { type: string, example: '18:30' }
 *                           hora_fim: { type: string, example: '20:10' }
 *                           grupo: { type: integer }
 *                           qtd_alunos: { type: integer, nullable: true }
 *                           docente_id: { type: integer }
 *                           docente_nome: { type: string }
 *                           disciplina: { type: string, nullable: true }
 *                     - type: array
 *                       description: Modo mensal (?mes=AAAA-MM)
 *                       items:
 *                         type: object
 *                         properties:
 *                           data: { type: string, format: date }
 *                           turnos:
 *                             type: object
 *                             properties:
 *                               MANHA: { type: string, enum: [LIVRE, QUASE_OCUPADO, OCUPADO] }
 *                               TARDE: { type: string, enum: [LIVRE, QUASE_OCUPADO, OCUPADO] }
 *                               NOITE: { type: string, enum: [LIVRE, QUASE_OCUPADO, OCUPADO] }
 *       '400': { description: Informe mes ou data em formato válido }
 *       '404': { description: Laboratório não encontrado }
 */

/**
 * @openapi
 * components:
 *   schemas:
 *     Laboratorio:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         area_id:
 *           type: integer
 *           example: 1
 *         area_codigo:
 *           type: string
 *           enum: [SAUDE, TI]
 *           example: SAUDE
 *         nome:
 *           type: string
 *           example: Laboratório de Anatomia
 *         localizacao:
 *           type: string
 *           nullable: true
 *           example: Bloco B, sala 204
 *         capacidade:
 *           type: integer
 *           example: 35
 *         descricao:
 *           type: string
 *           nullable: true
 *         ativo:
 *           type: boolean
 *     Equipamento:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         nome:
 *           type: string
 *           example: Projetor Multimídia
 *         descricao:
 *           type: string
 *           nullable: true
 *         quantidade:
 *           type: integer
 *           example: 1
 *         estado:
 *           type: string
 *           enum: [OPERACIONAL, EM_MANUTENCAO]
 *     LaboratorioInput:
 *       allOf:
 *         - $ref: '#/components/schemas/LaboratorioCampos'
 *         - required: [area_id, nome, capacidade]
 *     LaboratorioUpdateInput:
 *       allOf:
 *         - $ref: '#/components/schemas/LaboratorioCampos'
 *         - required: [nome, capacidade]
 *     LaboratorioCampos:
 *       type: object
 *       properties:
 *         area_id:
 *           type: integer
 *           description: Obrigatória no cadastro. Na edição é opcional; se vier, precisa ser a área atual (não pode ser alterada nem ser null).
 *           minimum: 1
 *           maximum: 255
 *           example: 1
 *         nome:
 *           type: string
 *           maxLength: 100
 *           example: Laboratório de Anatomia
 *         localizacao:
 *           type: string
 *           maxLength: 120
 *           example: Bloco B, sala 204
 *         capacidade:
 *           type: integer
 *           minimum: 1
 *           maximum: 65535
 *           example: 35
 *         descricao:
 *           type: string
 *           maxLength: 2000
 */

/**
 * @openapi
 * /laboratorios:
 *   post:
 *     summary: Cadastrar laboratório (Técnico ou Coordenação)
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LaboratorioInput'
 *     responses:
 *       '201':
 *         description: Laboratório criado
 *       '400':
 *         description: Dados inválidos ou área inexistente
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '409':
 *         description: Já existe um laboratório com este nome nesta área
 *   get:
 *     summary: Listar laboratórios
 *     description: Sem o parâmetro `ativo`, lista só os laboratórios ativos. `ativo=false` e `ativo=todos` são só para Técnico e Coordenação.
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: area_id
 *         schema:
 *           type: integer
 *       - in: query
 *         name: ativo
 *         schema:
 *           type: string
 *           enum: ['true', 'false', todos]
 *           default: 'true'
 *     responses:
 *       '200':
 *         description: Lista de laboratórios
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Laboratorio'
 *       '400':
 *         description: Filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Docente tentando listar laboratórios inativos
 */
router.post(
  '/',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  createLaboratorio,
);
router.get('/', authMiddleware, listLaboratorios);

/**
 * @openapi
 * /laboratorios/status-ao-vivo:
 *   get:
 *     summary: Status em tempo real dos laboratórios ativos (Técnico ou Coordenação)
 *     description: Retorna a situação atual de cada laboratório ativo. Fica EM_AULA se houver aula iniciada em andamento (agora <= hora_fim) ou reserva aprovada cobrindo o horário atual sem encerramento antecipado. Aulas finalizadas antes do horário previsto liberam o laboratório imediatamente (LIVRE).
 *     tags: [Laboratórios]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Situação atual (EM_AULA ou LIVRE) de cada laboratório ativo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Status ao vivo retornado com sucesso' }
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       laboratorio_id: { type: integer, example: 1 }
 *                       situacao: { type: string, enum: [EM_AULA, LIVRE], example: 'EM_AULA' }
 *                       docente: { type: string, nullable: true, example: 'Prof. Diego' }
 *                       disciplina: { type: string, nullable: true, example: 'Banco de Dados' }
 *                       hora_inicio: { type: string, nullable: true, example: '18:30' }
 *                       hora_fim: { type: string, nullable: true, example: '20:10' }
 *                       proxima_reserva: { type: string, nullable: true, example: '20:15' }
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.get(
  '/status-ao-vivo',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  getStatusAoVivo,
);

/**
 * @openapi
 * /laboratorios/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema:
 *         type: integer
 *   get:
 *     summary: Buscar laboratório por ID
 *     description: Para o Docente, um laboratório inativo responde 404.
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Laboratório encontrado, com os equipamentos (sem os inativos)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   allOf:
 *                     - $ref: '#/components/schemas/Laboratorio'
 *                     - type: object
 *                       properties:
 *                         equipamentos:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/Equipamento'
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '404':
 *         description: Laboratório não encontrado
 *   put:
 *     summary: Atualizar laboratório (Técnico ou Coordenação)
 *     description: >
 *       Substituição completa: o corpo enviado passa a ser o laboratório.
 *       **localizacao e descricao omitidas ou vazias são gravadas como null** (para mantê-las, envie os valores atuais).
 *       A área não pode ser alterada, porque ela define as regras de reserva: o area_id pode ser omitido
 *       (a área atual é mantida), mas não pode vir null nem diferente da área atual (400).
 *       Para mudar de área, desative o laboratório e cadastre outro.
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LaboratorioUpdateInput'
 *     responses:
 *       '200':
 *         description: Laboratório atualizado
 *       '400':
 *         description: Dados inválidos, area_id null ou tentativa de alterar a área
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Laboratório não encontrado
 *       '409':
 *         description: Já existe um laboratório com este nome nesta área
 *   delete:
 *     summary: Desativar laboratório (somente Coordenação)
 *     description: Não apaga o registro; marca como inativo para preservar o histórico de reservas.
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Laboratório desativado
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Laboratório não encontrado ou já desativado
 */
router.get('/:id', authMiddleware, getLaboratorio);
router.get('/:id/disponibilidade', authMiddleware, getDisponibilidade);

/**
 * @openapi
 * /laboratorios/{id}/dashboard:
 *   get:
 *     summary: Dashboard de métricas de um laboratório (Técnico ou Coordenação)
 *     tags: [Laboratórios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *       - in: query
 *         name: periodo
 *         schema:
 *           type: string
 *           enum: [DIA, SEMANA, MES]
 *           default: SEMANA
 *     responses:
 *       '200':
 *         description: Métricas do laboratório no período e agendamentos da semana
 *       '400':
 *         description: ID ou período inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Laboratório não encontrado
 */
router.get(
  '/:id/dashboard',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  getDashboard,
);
router.put(
  '/:id',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  updateLaboratorio,
);
router.delete('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), deleteLaboratorio);

/**
 * @openapi
 * /laboratorios/{id}/reativar:
 *   patch:
 *     summary: Reativar laboratório desativado (somente Coordenação)
 *     description: Desfaz a desativação. Como o nome é único dentro da área, este é o caminho para voltar a usar um laboratório desativado.
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       '200':
 *         description: Laboratório reativado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Laboratorio'
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Laboratório não encontrado ou já ativo
 */
router.patch(
  '/:id/reativar',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  reactivateLaboratorio,
);
/**
 * @openapi
 * /laboratorios/{id}/foto:
 *   get:
 *     summary: Foto do laboratório
 *     description: Devolve a imagem. É pública (sem token) para poder ser usada direto em uma tag de imagem.
 *     tags:
 *       - Laboratórios
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       '200':
 *         description: Imagem (JPG, PNG ou WEBP)
 *         content:
 *           image/*:
 *             schema:
 *               type: string
 *               format: binary
 *       '400':
 *         description: ID inválido
 *       '404':
 *         description: O laboratório não tem foto
 *   post:
 *     summary: Enviar ou trocar a foto do laboratório (Técnico e Coordenação)
 *     description: Envio multipart no campo `foto`. JPG, PNG ou WEBP, até 5 MB.
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [foto]
 *             properties:
 *               foto:
 *                 type: string
 *                 format: binary
 *     responses:
 *       '200':
 *         description: Foto atualizada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/Laboratorio'
 *       '400':
 *         description: ID inválido, foto ausente ou tipo não permitido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Laboratório não encontrado
 *       '413':
 *         description: Foto maior que 5 MB
 *   delete:
 *     summary: Remover a foto do laboratório (Técnico e Coordenação)
 *     tags:
 *       - Laboratórios
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       '200':
 *         description: Foto removida
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Laboratório não encontrado
 */
router.get('/:id/foto', getFoto);
router.post(
  '/:id/foto',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  receberFoto,
  uploadFoto,
);
router.delete(
  '/:id/foto',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  deleteFoto,
);

/**
 * @openapi
 * /laboratorios/{id}/equipamentos:
 *   get:
 *     summary: Listar equipamentos de um laboratório
 *     tags: [Equipamentos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Lista de equipamentos do laboratório }
 *       '404': { description: Laboratório não encontrado }
 *   post:
 *     summary: Cadastrar equipamento em um laboratório (Técnico e Coordenação)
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
 *       '201': { description: Equipamento cadastrado }
 *       '400': { description: Dados inválidos }
 *       '403': { description: Técnico fora da própria área }
 *       '404': { description: Laboratório não encontrado }
 *       '409': { description: Patrimônio duplicado }
 */
router.get('/:id/equipamentos', authMiddleware, listEquipamentosByLaboratorio);
router.post(
  '/:id/equipamentos',
  authMiddleware,
  roleMiddleware('TECNICO', 'COORDENACAO', 'ADMIN'),
  createEquipamento,
);

export default router;
