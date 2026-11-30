import express from 'express';
import {
  getOcupacao,
  getMetricas,
  getCompleto,
  exportarRelatorio,
  exportarRelatorioPdf,
} from '../controllers/relatorioController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /relatorios/ocupacao:
 *   get:
 *     summary: Relatório de ocupação dos laboratórios (somente Coordenação)
 *     tags: [Relatórios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: area_codigo
 *         schema:
 *           type: string
 *           enum: [SAUDE, TI]
 *       - in: query
 *         name: mes_ano
 *         schema:
 *           type: string
 *           example: '2026-11'
 *         description: Último mês da janela (padrão, o mês atual)
 *       - in: query
 *         name: periodo_meses
 *         description: Tamanho da janela em meses, terminando em mes_ano
 *         schema:
 *           type: integer
 *           enum: [1, 3, 6]
 *           default: 1
 *     responses:
 *       '200':
 *         description: Indicadores de ocupação, horas reservadas, top docentes e horários de pico
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 periodo:
 *                   type: object
 *                   properties:
 *                     inicio:
 *                       type: string
 *                       example: '2026-09'
 *                     fim:
 *                       type: string
 *                       example: '2026-11'
 *                     meses:
 *                       type: integer
 *                       example: 3
 *                 ocupacaoGeral:
 *                   type: object
 *                 horasReservadas:
 *                   type: number
 *                 docentesTop:
 *                   type: array
 *                   items:
 *                     type: object
 *                 horariosPico:
 *                   type: array
 *                   items:
 *                     type: object
 *       '400':
 *         description: Filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.get('/ocupacao', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), getOcupacao);

/**
 * @openapi
 * /relatorios/metricas:
 *   get:
 *     summary: Métricas gerenciais de BI do fluxo de reservas (somente Coordenação)
 *     tags: [Relatórios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: area_codigo
 *         schema:
 *           type: string
 *           enum: [SAUDE, TI]
 *       - in: query
 *         name: mes_ano
 *         schema:
 *           type: string
 *           example: '2026-11'
 *         description: Último mês da janela (padrão, o mês atual)
 *       - in: query
 *         name: periodo_meses
 *         description: Tamanho da janela em meses, terminando em mes_ano
 *         schema:
 *           type: integer
 *           enum: [1, 3, 6]
 *           default: 1
 *     responses:
 *       '200':
 *         description: Contagem por status, taxas de aprovação/rejeição e tempo médio de aprovação
 *       '400':
 *         description: Filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.get('/metricas', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), getMetricas);

/**
 * @openapi
 * /relatorios/exportar:
 *   get:
 *     summary: Exportar relatório de reservas em CSV (somente Coordenação)
 *     tags: [Relatórios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: area_codigo
 *         schema:
 *           type: string
 *           enum: [SAUDE, TI]
 *       - in: query
 *         name: mes_ano
 *         schema:
 *           type: string
 *           example: '2026-11'
 *         description: Último mês da janela (padrão, o mês atual)
 *       - in: query
 *         name: periodo_meses
 *         description: Tamanho da janela em meses, terminando em mes_ano
 *         schema:
 *           type: integer
 *           enum: [1, 3, 6]
 *           default: 1
 *     responses:
 *       '200':
 *         description: Arquivo CSV com BOM UTF-8 e delimitador ponto e vírgula
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *       '400':
 *         description: Filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.get('/exportar', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), exportarRelatorio);

/**
 * @openapi
 * /relatorios/completo:
 *   get:
 *     summary: Relatório gerencial completo de BI (somente Coordenação)
 *     tags: [Relatórios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: area_codigo
 *         schema:
 *           type: string
 *           enum: [SAUDE, TI]
 *       - in: query
 *         name: mes_ano
 *         schema:
 *           type: string
 *           example: '2026-11'
 *       - in: query
 *         name: periodo_meses
 *         schema:
 *           type: integer
 *           enum: [1, 3, 6]
 *           default: 1
 *     responses:
 *       '200':
 *         description: Indicadores consolidados, ocupação por laboratório, execução de aulas, feedbacks, infraestrutura e rankings
 *       '400':
 *         description: Filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.get('/completo', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), getCompleto);

/**
 * @openapi
 * /relatorios/exportar-pdf:
 *   get:
 *     summary: Exportar relatório gerencial de BI em PDF (somente Coordenação)
 *     tags: [Relatórios]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: area_codigo
 *         schema:
 *           type: string
 *           enum: [SAUDE, TI]
 *       - in: query
 *         name: mes_ano
 *         schema:
 *           type: string
 *           example: '2026-11'
 *       - in: query
 *         name: periodo_meses
 *         schema:
 *           type: integer
 *           enum: [1, 3, 6]
 *           default: 1
 *     responses:
 *       '200':
 *         description: Documento PDF com indicadores, ocupação por laboratório, rankings e detalhamento
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       '400':
 *         description: Filtro inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.get(
  '/exportar-pdf',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  exportarRelatorioPdf,
);

export default router;
