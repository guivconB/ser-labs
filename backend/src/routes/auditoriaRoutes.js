import express from 'express';
import { listAuditoria } from '../controllers/auditoriaController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     AuditLogItem:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 42
 *         unidade_id:
 *           type: integer
 *           nullable: true
 *           example: 1
 *         unidade_codigo:
 *           type: string
 *           nullable: true
 *           example: AJU
 *         unidade_nome:
 *           type: string
 *           nullable: true
 *           example: Unidade Aracaju
 *         usuario_id:
 *           type: integer
 *           nullable: true
 *           example: 1
 *         usuario_nome:
 *           type: string
 *           nullable: true
 *           description: Nome do autor da ação ou "Usuário anonimizado" quando a conta foi anonimizada pela LGPD.
 *           example: Coordenação Geral
 *         acao:
 *           type: string
 *           example: UPDATE_USER
 *         entidade:
 *           type: string
 *           example: usuarios
 *         entidade_id:
 *           type: integer
 *           nullable: true
 *           example: 15
 *         detalhes:
 *           type: object
 *           nullable: true
 *           description: Metadados operacionais sem dados pessoais (ex. campos_alterados e alteracoes de campos não pessoais).
 *           example:
 *             campos_alterados: [nome]
 *         criado_em:
 *           type: string
 *           format: date-time
 *           example: '2026-12-03T14:20:00.000Z'
 *     AuditLogPagination:
 *       type: object
 *       properties:
 *         page:
 *           type: integer
 *           example: 1
 *         limit:
 *           type: integer
 *           example: 20
 *         total:
 *           type: integer
 *           example: 45
 *         total_pages:
 *           type: integer
 *           example: 3
 */

/**
 * @openapi
 * /auditoria:
 *   get:
 *     summary: Consultar a trilha de auditoria (Admin e Coordenação)
 *     description: |
 *       Retorna os registros de auditoria ordenados da ação mais recente para a mais antiga, com paginação e filtros.
 *
 *       **Regras de acesso e sigilo:**
 *       - `ADMIN` visualiza todas as unidades; quando o header `X-Unidade-Id` (ou o filtro `unidade_id`) é informado, o resultado é filtrado para a unidade solicitada.
 *       - `COORDENACAO` visualiza somente as próprias unidades vinculadas como Coordenação (retorna `403` para outras unidades) e **nunca** visualiza registros cujo autor ou alvo seja `ADMIN`.
 *       - Demais perfis recebem `403`.
 *       - Autores anonimizados pela LGPD aparecem com `usuario_nome: "Usuário anonimizado"`.
 *       - `detalhes` nunca contém valores de campos pessoais.
 *     tags: [Auditoria]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/UnidadeHeader'
 *       - in: query
 *         name: de
 *         schema:
 *           type: string
 *           format: date
 *           example: '2026-12-01'
 *         description: Data inicial do período (AAAA-MM-DD, inclusiva).
 *       - in: query
 *         name: ate
 *         schema:
 *           type: string
 *           format: date
 *           example: '2026-12-03'
 *         description: Data final do período (AAAA-MM-DD, inclusiva).
 *       - in: query
 *         name: acao
 *         schema:
 *           type: string
 *           example: UPDATE_USER
 *         description: Filtra pelo código da ação (ex. CREATE_USER, UPDATE_USER, CANCEL_RESERVATION).
 *       - in: query
 *         name: entidade
 *         schema:
 *           type: string
 *           example: usuarios
 *         description: Filtra pela entidade auditada (ex. usuarios, unidades, instituicoes, usuario_unidades, laboratorios, reservas, turmas).
 *       - in: query
 *         name: usuario_id
 *         schema:
 *           type: integer
 *           minimum: 1
 *           example: 1
 *         description: Filtra pelo ID do autor da ação.
 *       - in: query
 *         name: unidade_id
 *         schema:
 *           type: integer
 *           minimum: 1
 *           example: 1
 *         description: Filtra por unidade específica (para COORDENACAO, deve ser uma unidade em que atua como Coordenação).
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Número da página (a partir de 1).
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Quantidade de itens por página (teto de 100).
 *     responses:
 *       '200':
 *         description: Trilha de auditoria retornada com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Trilha de auditoria retornada com sucesso
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/AuditLogItem'
 *                 pagination:
 *                   $ref: '#/components/schemas/AuditLogPagination'
 *             example:
 *               message: Trilha de auditoria retornada com sucesso
 *               data:
 *                 - id: 42
 *                   unidade_id: 1
 *                   unidade_codigo: AJU
 *                   unidade_nome: Unidade Aracaju
 *                   usuario_id: 1
 *                   usuario_nome: Coordenação Geral
 *                   acao: UPDATE_USER
 *                   entidade: usuarios
 *                   entidade_id: 15
 *                   detalhes:
 *                     campos_alterados: [nome]
 *                   criado_em: '2026-12-03T14:20:00.000Z'
 *               pagination:
 *                 page: 1
 *                 limit: 20
 *                 total: 1
 *                 total_pages: 1
 *       '400':
 *         description: Parâmetro de filtro ou paginação inválido
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       '401':
 *         description: Não autenticado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       '403':
 *         description: Perfil sem permissão ou unidade fora do escopo da Coordenação
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 *       '500':
 *         description: Erro interno ao consultar a auditoria
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Erro'
 */
router.get('/', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), listAuditoria);

export default router;
