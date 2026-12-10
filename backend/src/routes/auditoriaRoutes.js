import express from 'express';
import { exportAuditoria, listAuditoria } from '../controllers/auditoriaController.js';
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
 *         unidade_timezone:
 *           type: string
 *           nullable: true
 *           example: America/Maceio
 *         usuario_id:
 *           type: integer
 *           nullable: true
 *           example: 1
 *         usuario_nome:
 *           type: string
 *           nullable: true
 *           description: Nome do autor da ação ou "Usuário anonimizado" quando a conta foi anonimizada pela LGPD.
 *           example: Coordenação Geral
 *         usuario_perfil:
 *           type: string
 *           nullable: true
 *           enum: [DOCENTE, TECNICO, COORDENACAO, ADMIN]
 *           description: Perfil do autor no momento da ação.
 *           example: COORDENACAO
 *         acao:
 *           type: string
 *           example: UPDATE_USER
 *         resultado:
 *           type: string
 *           enum: [SUCESSO, FALHA]
 *           example: SUCESSO
 *         entidade:
 *           type: string
 *           example: usuarios
 *         entidade_id:
 *           type: integer
 *           nullable: true
 *           example: 15
 *         entidade_codigo:
 *           type: string
 *           nullable: true
 *           description: Código legível da entidade quando aplicável (ex. código da reserva SAU-2026-00042).
 *           example: SAU-2026-00042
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
 *         criado_em_local:
 *           type: string
 *           nullable: true
 *           description: Data e hora formatadas no fuso horário da unidade (dd/MM/yyyy HH:mm).
 *           example: '03/12/2026 11:20'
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
 *     summary: Consultar o histórico de atividades / trilha de auditoria (Admin e Coordenação)
 *     description: |
 *       Retorna os registros de atividades do sistema ordenados da ação mais recente para a mais antiga, com paginação e filtros.
 *       Os registros são imutáveis (não existem rotas de edição nem de exclusão).
 *
 *       **Regras de acesso e sigilo:**
 *       - `ADMIN` visualiza todas as unidades; quando o header `X-Unidade-Id` (ou o filtro `unidade_id`) é informado, o resultado é filtrado para a unidade solicitada.
 *       - `COORDENACAO` visualiza somente as próprias unidades vinculadas como Coordenação (retorna `403` para outras unidades) e **nunca** visualiza registros cujo autor ou alvo seja `ADMIN`.
 *       - Demais perfis recebem `403`.
 *       - Autores anonimizados pela LGPD aparecem com `usuario_nome: "Usuário anonimizado"`.
 *       - `detalhes` nunca contém dados pessoais ou senhas.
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
 *           example: CANCEL_RESERVATION
 *         description: Filtra pelo código da ação (ex. LOGIN_SUCCESS, LOGIN_FAILED, CREATE_RESERVATION, CANCEL_RESERVATION).
 *       - in: query
 *         name: entidade
 *         schema:
 *           type: string
 *           example: reservas
 *         description: Filtra pela entidade auditada (ex. autenticacao, usuarios, reservas, solicitacoes_troca, uso_laboratorio, feedbacks, lgpd, relatorios, laboratorios, equipamentos, turmas, unidades, instituicoes, usuario_unidades, auditoria).
 *       - in: query
 *         name: resultado
 *         schema:
 *           type: string
 *           enum: [SUCESSO, FALHA]
 *           example: SUCESSO
 *         description: Filtra pelo resultado da ação (SUCESSO ou FALHA).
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
 *         description: Histórico de atividades retornado com sucesso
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

/**
 * @openapi
 * /auditoria/export:
 *   get:
 *     summary: Exportar o histórico de atividades em CSV (Admin e Coordenação)
 *     description: |
 *       Exporta os registros filtrados em formato CSV UTF-8 (delimitador `;`), respeitando o mesmo escopo de unidade, ocultação de `ADMIN` para Coordenação e teto de 5.000 linhas por exportação (sinalizado no cabeçalho `X-Audit-Export-Truncated`).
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
 *         description: Data inicial (AAAA-MM-DD).
 *       - in: query
 *         name: ate
 *         schema:
 *           type: string
 *           format: date
 *         description: Data final (AAAA-MM-DD).
 *       - in: query
 *         name: acao
 *         schema:
 *           type: string
 *       - in: query
 *         name: entidade
 *         schema:
 *           type: string
 *       - in: query
 *         name: resultado
 *         schema:
 *           type: string
 *           enum: [SUCESSO, FALHA]
 *       - in: query
 *         name: usuario_id
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: unidade_id
 *         schema:
 *           type: integer
 *           minimum: 1
 *     responses:
 *       '200':
 *         description: Arquivo CSV gerado com sucesso
 *         headers:
 *           Content-Disposition:
 *             schema:
 *               type: string
 *             description: attachment; filename="historico-atividades-AAAA-MM-DD.csv"
 *           X-Audit-Export-Truncated:
 *             schema:
 *               type: string
 *               enum: ['true', 'false']
 *             description: Indica se o total de registros excedeu o teto de 5.000 linhas.
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *       '400':
 *         description: Parâmetro de filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão ou unidade fora do escopo da Coordenação
 *       '500':
 *         description: Erro interno ao exportar auditoria
 */
router.get('/export', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), exportAuditoria);

export default router;
