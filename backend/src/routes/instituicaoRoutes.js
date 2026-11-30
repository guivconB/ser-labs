import express from 'express';
import {
  createInstituicao,
  getInstituicao,
  listInstituicoes,
  updateInstituicao,
} from '../controllers/instituicaoController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Instituicao:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         codigo: { type: string, example: SER }
 *         nome: { type: string, example: Ser Educacional / UNINASSAU }
 *         cnpj: { type: string, nullable: true, example: '00.000.000/0001-00' }
 *         dominio_email: { type: string, nullable: true, example: serlabs.edu.br }
 *         ativo: { type: boolean }
 */

/**
 * @openapi
 * /instituicoes:
 *   get:
 *     summary: Listar instituições (somente ADMIN)
 *     tags: [Instituições]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: ativo
 *         schema: { type: string, enum: ['true', 'false', 'todos'] }
 *     responses:
 *       '200': { description: Lista de instituições }
 *       '401': { description: Não autenticado }
 *       '403': { description: Acesso restrito ao perfil ADMIN }
 *   post:
 *     summary: Cadastrar nova instituição (somente ADMIN)
 *     tags: [Instituições]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo, nome]
 *             properties:
 *               codigo: { type: string, example: UNINASSAU }
 *               nome: { type: string, example: UNINASSAU }
 *               cnpj: { type: string, nullable: true }
 *               dominio_email: { type: string, nullable: true, example: uninassau.edu.br }
 *     responses:
 *       '201': { description: Instituição criada com sucesso }
 *       '400': { description: Dados inválidos }
 *       '409': { description: Código ou CNPJ já cadastrado }
 */
router.get('/', authMiddleware, roleMiddleware('ADMIN'), listInstituicoes);
router.post('/', authMiddleware, roleMiddleware('ADMIN'), createInstituicao);

/**
 * @openapi
 * /instituicoes/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema: { type: integer }
 *   get:
 *     summary: Buscar instituição por ID (somente ADMIN)
 *     tags: [Instituições]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200': { description: Instituição encontrada }
 *       '404': { description: Instituição não encontrada }
 *   put:
 *     summary: Atualizar ou ativar/desativar instituição (somente ADMIN)
 *     tags: [Instituições]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200': { description: Instituição atualizada }
 *       '400': { description: Dados inválidos }
 *       '404': { description: Instituição não encontrada }
 *       '409': { description: Instituição possui unidades ativas vinculadas }
 */
router.get('/:id', authMiddleware, roleMiddleware('ADMIN'), getInstituicao);
router.put('/:id', authMiddleware, roleMiddleware('ADMIN'), updateInstituicao);

export default router;
