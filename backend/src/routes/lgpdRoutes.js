import express from 'express';
import {
  obterMeusDados,
  registrarConsentimento,
  solicitarExclusao,
} from '../controllers/lgpdController.js';
import {
  authMiddleware,
  authMiddlewareAllowPendingPassword,
} from '../middlewares/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * /lgpd/consentimentos:
 *   post:
 *     summary: Registrar consentimento explícito dos Termos de Uso e Política de Privacidade
 *     description: Registra data/hora, versão dos termos e origem do aceite do titular autenticado. Liberado também durante o fluxo de troca de senha temporária no primeiro acesso.
 *     tags:
 *       - LGPD
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [aceito]
 *             properties:
 *               aceito:
 *                 type: boolean
 *                 example: true
 *               versao:
 *                 type: string
 *                 example: "1.0"
 *               tipos:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [TERMOS_USO, POLITICA_PRIVACIDADE]
 *     responses:
 *       '201':
 *         description: Consentimento registrado com sucesso
 *       '400':
 *         description: Dados de consentimento inválidos
 *       '401':
 *         description: Não autenticado
 */
router.post('/consentimentos', authMiddlewareAllowPendingPassword, registrarConsentimento);

/**
 * @openapi
 * /lgpd/meus-dados:
 *   get:
 *     summary: Acessar dados pessoais, histórico de consentimentos e resumo de tratamento (Art. 18 LGPD)
 *     tags:
 *       - LGPD
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Dados do titular retornados com sucesso
 *       '401':
 *         description: Não autenticado
 *       '404':
 *         description: Titular não encontrado
 *   delete:
 *     summary: Solicitar exclusão e anonimização dos dados pessoais da própria conta (Art. 18, VI LGPD)
 *     description: Anonimiza nome, e-mail, matrícula e dados de perfil do titular, revoga tokens de redefinição e desativa o acesso, preservando a integridade referencial de reservas e ocorrências históricas.
 *     tags:
 *       - LGPD
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [senha_atual, confirmacao]
 *             properties:
 *               senha_atual:
 *                 type: string
 *               confirmacao:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       '200':
 *         description: Dados pessoais anonimizados e conta desativada
 *       '400':
 *         description: Senha atual incorreta ou confirmação ausente
 *       '401':
 *         description: Não autenticado
 *       '404':
 *         description: Conta não encontrada ou já anonimizada
 *       '409':
 *         description: Não é possível anonimizar a única conta de Coordenação ativa do sistema
 */
router.get('/meus-dados', authMiddleware, obterMeusDados);
router.delete('/meus-dados', authMiddleware, solicitarExclusao);

export default router;
