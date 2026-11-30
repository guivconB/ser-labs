import express from 'express';
import {
  createUnidade,
  deleteVinculo,
  getUnidade,
  listMinhasUnidades,
  listUnidades,
  listVinculos,
  updateUnidade,
  upsertVinculo,
} from '../controllers/unidadeController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   parameters:
 *     UnidadeHeader:
 *       in: header
 *       name: X-Unidade-Id
 *       required: false
 *       schema:
 *         type: integer
 *       description: ID da unidade (campus) ativa na requisição para usuários vinculados a múltiplas unidades.
 *   schemas:
 *     Unidade:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         instituicao_id:
 *           type: integer
 *           example: 1
 *         instituicao_codigo:
 *           type: string
 *           example: SER
 *         instituicao_nome:
 *           type: string
 *           example: Ser Educacional / UNINASSAU
 *         codigo:
 *           type: string
 *           example: AJU
 *         nome:
 *           type: string
 *           example: Unidade Aracaju
 *         cidade:
 *           type: string
 *           example: Aracaju
 *         uf:
 *           type: string
 *           example: SE
 *         timezone:
 *           type: string
 *           example: America/Maceio
 *         ativo:
 *           type: boolean
 */

/**
 * @openapi
 * /unidades/minhas:
 *   get:
 *     summary: Listar unidades às quais o usuário autenticado possui vínculo ativo
 *     tags:
 *       - Unidades
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Unidades vinculadas ao usuário
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Unidade'
 *       '401':
 *         description: Não autenticado
 */
router.get('/minhas', authMiddleware, listMinhasUnidades);

/**
 * @openapi
 * /unidades:
 *   get:
 *     summary: Listar todas as unidades cadastradas (somente Coordenação)
 *     tags:
 *       - Unidades
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: ativo
 *         schema:
 *           type: string
 *           enum: ['true', 'false', 'todos']
 *     responses:
 *       '200':
 *         description: Lista de unidades
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *   post:
 *     summary: Cadastrar nova unidade (somente Coordenação)
 *     tags:
 *       - Unidades
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, nome, cidade, uf]
 *             properties:
 *               instituicao_id:
 *                 type: integer
 *                 default: 1
 *               codigo:
 *                 type: string
 *                 example: MAO
 *               nome:
 *                 type: string
 *                 example: Unidade Manaus
 *               cidade:
 *                 type: string
 *                 example: Manaus
 *               uf:
 *                 type: string
 *                 example: AM
 *               timezone:
 *                 type: string
 *                 example: America/Manaus
 *     responses:
 *       '201':
 *         description: Unidade criada com sucesso
 *       '400':
 *         description: Dados inválidos
 *       '409':
 *         description: Já existe uma unidade com este código nesta instituição
 */
router.get('/', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), listUnidades);
router.post('/', authMiddleware, roleMiddleware('ADMIN'), createUnidade);

/**
 * @openapi
 * /unidades/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema:
 *         type: integer
 *   get:
 *     summary: Buscar unidade por ID (somente Coordenação)
 *     tags:
 *       - Unidades
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Unidade encontrada
 *       '400':
 *         description: ID inválido
 *       '404':
 *         description: Unidade não encontrada
 *   put:
 *     summary: Atualizar unidade (somente Coordenação)
 *     tags:
 *       - Unidades
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, nome, cidade, uf]
 *             properties:
 *               codigo:
 *                 type: string
 *               nome:
 *                 type: string
 *               cidade:
 *                 type: string
 *               uf:
 *                 type: string
 *               timezone:
 *                 type: string
 *               ativo:
 *                 type: boolean
 *     responses:
 *       '200':
 *         description: Unidade atualizada
 *       '400':
 *         description: Dados inválidos
 *       '404':
 *         description: Unidade não encontrada
 *       '409':
 *         description: Código duplicado na instituição
 */
router.get('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), getUnidade);
router.put('/:id', authMiddleware, roleMiddleware('ADMIN'), updateUnidade);

/**
 * @openapi
 * /unidades/{id}/vinculos:
 *   get:
 *     summary: Listar vínculos de usuários de uma unidade (ADMIN ou Coordenação da unidade; oculta ADMIN)
 *     tags: [Unidades]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '200': { description: Lista de vínculos }
 *       '403': { description: Sem permissão na unidade }
 *   post:
 *     summary: Vincular ou atualizar vínculo de usuário na unidade (ADMIN ou Coordenação da unidade)
 *     tags: [Unidades]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       '201': { description: Vínculo salvo }
 *       '400': { description: Dados inválidos }
 *       '403': { description: Sem permissão na unidade }
 * /unidades/{id}/vinculos/{usuarioId}:
 *   put:
 *     summary: Atualizar perfil/área/status do vínculo do usuário na unidade
 *     tags: [Unidades]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200': { description: Vínculo atualizado }
 *   delete:
 *     summary: Desativar vínculo do usuário na unidade
 *     tags: [Unidades]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200': { description: Vínculo desativado }
 */
router.get('/:id/vinculos', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), listVinculos);
router.post('/:id/vinculos', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), upsertVinculo);
router.put(
  '/:id/vinculos/:usuarioId',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  upsertVinculo,
);
router.delete(
  '/:id/vinculos/:usuarioId',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  deleteVinculo,
);

export default router;
