import express from 'express';
import multer from 'multer';

import {
  createUser,
  loginUser,
  logoutUser,
  changeOwnPassword,
  updateOwnProfile,
  listUsers,
  getUser,
  updateUser,
  deleteUser,
  reactivateUser,
  importUsers,
  forgotPassword,
  resetPassword,
} from '../controllers/userController.js';

import {
  authMiddleware,
  authMiddlewareAllowPendingPassword,
} from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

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

const router = express.Router();

/**
 * @openapi
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *   schemas:
 *     Usuario:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         unidade_id:
 *           type: integer
 *           example: 1
 *         nome:
 *           type: string
 *           example: Maria Souza
 *         email:
 *           type: string
 *           example: maria@faculdade.edu.br
 *         matricula:
 *           type: string
 *           nullable: true
 *         perfil:
 *           type: string
 *           enum: [DOCENTE, TECNICO, COORDENACAO]
 *         curso_vinculado:
 *           type: string
 *           nullable: true
 *         setor:
 *           type: string
 *           nullable: true
 *         turno:
 *           type: string
 *           enum: [MANHA, TARDE, NOITE]
 *           nullable: true
 *         area_id:
 *           type: integer
 *           nullable: true
 *         ativo:
 *           type: boolean
 *         criado_em:
 *           type: string
 *           format: date-time
 *         unidade:
 *           $ref: '#/components/schemas/Unidade'
 *         unidades:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Unidade'
 *     UsuarioResumo:
 *       type: object
 *       required: [id, nome, email, perfil, ativo]
 *       properties:
 *         id: { type: integer }
 *         nome: { type: string }
 *         email: { type: string }
 *         matricula: { type: string, nullable: true }
 *         perfil: { type: string, enum: [DOCENTE, TECNICO, COORDENACAO] }
 *         area_id: { type: integer, nullable: true }
 *         ativo: { type: boolean }
 *         anonimizado: { type: boolean }
 *     Erro:
 *       type: object
 *       properties:
 *         error:
 *           type: string
 */

/**
 * @openapi
 * /users/login:
 *   post:
 *     summary: Login de usuário
 *     tags:
 *       - Usuários
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, senha]
 *             properties:
 *               email:
 *                 type: string
 *               senha:
 *                 type: string
 *     responses:
 *       '200':
 *         description: Login realizado; retorna o token JWT
 *       '400':
 *         description: email e senha são obrigatórios
 *       '401':
 *         description: Email ou senha inválidos
 */
router.post('/login', loginUser);

/**
 * @openapi
 * /users/logout:
 *   post:
 *     summary: Registrar logout do usuário autenticado na trilha de atividades
 *     description: Registra o encerramento da sessão no histórico de atividades (inclusive para contas com senha temporária pendente). O descarte do token JWT ocorre no cliente.
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Logout registrado com sucesso
 *       '401':
 *         description: Não autenticado
 */
router.post('/logout', authMiddlewareAllowPendingPassword, logoutUser);

/**
 * @openapi
 * /users/esqueci-senha:
 *   post:
 *     summary: Pedir o link de redefinição de senha por email
 *     description: Rota pública. Se o email for de uma conta ativa, envia um link de uso único que vale por 60 minutos. A resposta é a mesma exista ou não a conta, para não revelar quais emails estão cadastrados. Um novo pedido invalida os links anteriores, e pedidos repetidos em menos de 1 minuto não geram outro email.
 *     tags:
 *       - Usuários
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       '200':
 *         description: Pedido registrado (o email só é enviado se a conta existir e estiver ativa)
 *       '400':
 *         description: email é obrigatório
 */
router.post('/esqueci-senha', forgotPassword);

/**
 * @openapi
 * /users/redefinir-senha:
 *   post:
 *     summary: Criar uma nova senha com o token recebido por email
 *     description: Rota pública. O token vem no link enviado por /users/esqueci-senha e só pode ser usado uma vez. Depois da troca, o usuário recebe um email avisando que a senha foi alterada.
 *     tags:
 *       - Usuários
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, senha_nova]
 *             properties:
 *               token:
 *                 type: string
 *               senha_nova:
 *                 type: string
 *                 minLength: 8
 *                 maxLength: 72
 *     responses:
 *       '200':
 *         description: Senha redefinida
 *       '400':
 *         description: Dados inválidos, ou link inválido, expirado ou já usado
 */
router.post('/redefinir-senha', resetPassword);

/**
 * @openapi
 * /users:
 *   post:
 *     summary: Cadastrar usuário (somente Coordenação)
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, email, perfil]
 *             properties:
 *               nome:
 *                 type: string
 *               email:
 *                 type: string
 *               perfil:
 *                 type: string
 *                 enum: [DOCENTE, TECNICO, COORDENACAO]
 *               matricula:
 *                 type: string
 *               curso_vinculado:
 *                 type: string
 *                 description: Docente
 *               setor:
 *                 type: string
 *                 description: Coordenação
 *               turno:
 *                 type: string
 *                 enum: [MANHA, TARDE, NOITE]
 *                 description: Técnico
 *               area_id:
 *                 type: integer
 *     responses:
 *       '201':
 *         description: Conta criada; retorna a senha temporária
 *       '400':
 *         description: Dados inválidos
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '409':
 *         description: Email ou matrícula já cadastrados
 *   get:
 *     summary: Listar usuários (somente Coordenação; campos de diretório minimizados)
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Lista de usuários
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UsuarioResumo'
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
router.post('/', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), createUser);
router.get('/', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), listUsers);

/**
 * @openapi
 * /users/import:
 *   post:
 *     summary: Importar usuários em lote via CSV (somente Coordenação)
 *     description: Recebe um arquivo CSV (campo `arquivo`) e processa linha a linha, gerando senha temporária com must_change_password = TRUE. Linhas inválidas são reportadas em `erros` sem abortar o lote.
 *     tags:
 *       - Usuários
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
 *     responses:
 *       '200':
 *         description: Importação processada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string }
 *                 criados: { type: integer }
 *                 erros:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       linha: { type: integer }
 *                       motivo: { type: string }
 *       '400':
 *         description: Arquivo ausente, vazio ou malformado
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 */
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

router.post(
  '/import',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  handleCsvUpload,
  importUsers,
);

/**
 * @openapi
 * /users/me/password:
 *   put:
 *     summary: Trocar a própria senha (primeiro acesso ou rotina)
 *     description: Exige a senha atual (a temporária, no primeiro acesso) e encerra a obrigação de troca. Erros de senha respondem 400, nunca 401. É a única rota liberada para quem ainda está com a senha temporária; todas as outras respondem 403 com code PASSWORD_CHANGE_REQUIRED até a troca.
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [senha_atual, senha_nova]
 *             properties:
 *               senha_atual:
 *                 type: string
 *               senha_nova:
 *                 type: string
 *                 minLength: 8
 *                 maxLength: 72
 *     responses:
 *       '200':
 *         description: Senha alterada
 *       '400':
 *         description: Dados inválidos, senha atual incorreta ou nova senha igual à atual
 *       '401':
 *         description: Não autenticado
 */
// Única rota liberada para quem ainda está com a senha temporária
router.put('/me/password', authMiddlewareAllowPendingPassword, changeOwnPassword);

/**
 * @openapi
 * /users/me:
 *   put:
 *     summary: Atualizar dados não-sensíveis do próprio usuário (/minha-conta)
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nome: { type: string, maxLength: 120 }
 *               matricula: { type: string, maxLength: 30, nullable: true }
 *               curso_vinculado: { type: string, maxLength: 120, nullable: true }
 *               setor: { type: string, maxLength: 80, nullable: true }
 *               turno: { type: string, enum: [MANHA, TARDE, NOITE], nullable: true }
 *     responses:
 *       '200':
 *         description: Perfil atualizado com sucesso
 *       '400':
 *         description: Dados inválidos
 *       '401':
 *         description: Não autenticado
 *       '409':
 *         description: Matrícula já em uso
 */
router.put('/me', authMiddleware, updateOwnProfile);

/**
 * @openapi
 * /users/{id}:
 *   parameters:
 *     - in: path
 *       name: id
 *       required: true
 *       schema:
 *         type: integer
 *   get:
 *     summary: Buscar o próprio usuário ou qualquer usuário como Coordenação
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Usuário encontrado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Usuario'
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Acesso permitido somente ao próprio perfil ou à Coordenação
 *       '404':
 *         description: Usuário não encontrado
 *   put:
 *     summary: Editar os dados de um usuário (Coordenação e ADMIN)
 *     description: |
 *       Aceita os mesmos campos do cadastro. Campos omitidos não mudam. Perfil e área valem para a
 *       unidade ativa (vínculo em `usuario_unidades`) e são gravados numa transação.
 *       Ao trocar o perfil, os campos que não valem para o novo perfil são limpos
 *       (`curso_vinculado` só vale para Docente, `setor` para Coordenação e `turno` para Técnico).
 *       Técnico exige `area_id`.
 *       A auditoria (`UPDATE_USER`) registra quais campos mudaram; nome, e-mail e matrícula entram sem o valor.
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nome, email]
 *             properties:
 *               nome:
 *                 type: string
 *                 maxLength: 120
 *               email:
 *                 type: string
 *               perfil:
 *                 type: string
 *                 enum: [DOCENTE, TECNICO, COORDENACAO]
 *                 description: ADMIN não pode ser atribuído pela API (403).
 *               matricula:
 *                 type: string
 *                 nullable: true
 *                 maxLength: 30
 *               curso_vinculado:
 *                 type: string
 *                 nullable: true
 *                 maxLength: 120
 *               setor:
 *                 type: string
 *                 nullable: true
 *                 maxLength: 80
 *               turno:
 *                 type: string
 *                 nullable: true
 *                 enum: [MANHA, TARDE, NOITE]
 *               area_id:
 *                 type: integer
 *                 nullable: true
 *           example:
 *             nome: Maria Souza
 *             email: maria@faculdade.edu.br
 *             perfil: TECNICO
 *             turno: NOITE
 *             area_id: 1
 *     responses:
 *       '200':
 *         description: Usuário atualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/Usuario'
 *       '400':
 *         description: Dados inválidos (perfil ou turno fora do enum, tamanho excedido, Técnico sem área ou `area_id` inexistente)
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão ou tentativa de atribuir ADMIN
 *       '404':
 *         description: Usuário não encontrado
 *       '409':
 *         description: |
 *           Conflito. `error` traz a mensagem e, nas regras de perfil, `code` indica o motivo:
 *           `PROPRIO_PERFIL` (a Coordenação tentou mudar o próprio perfil),
 *           `ULTIMA_COORDENACAO` (é a única Coordenação ativa da unidade),
 *           `DOCENTE_COM_PENDENCIAS` (o Docente tem turmas ativas ou reservas futuras; `detalhes` traz
 *           `turmas_ativas` e `reservas_futuras`), `PERFIL_ADMIN` (conta ADMIN).
 *           Sem `code`: e-mail ou matrícula já cadastrados, ou conta anonimizada pela LGPD.
 *         content:
 *           application/json:
 *             example:
 *               error: O docente ainda tem 1 turma(s) ativa(s) e 2 reserva(s) futura(s) nesta unidade. Transfira ou cancele antes de mudar o perfil.
 *               code: DOCENTE_COM_PENDENCIAS
 *               detalhes:
 *                 turmas_ativas: 1
 *                 reservas_futuras: 2
 *   delete:
 *     summary: Desativar usuário (somente Coordenação)
 *     description: Marca ativo = FALSE. O registro é mantido porque reservas, aprovações e ocorrências apontam para ele.
 *     tags:
 *       - Usuários
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Usuário desativado
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão ou tentativa de desativar a própria conta
 *       '404':
 *         description: Usuário não encontrado ou já desativado
 */
router.get('/:id', authMiddleware, getUser);
router.put('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), updateUser);
router.delete('/:id', authMiddleware, roleMiddleware('COORDENACAO', 'ADMIN'), deleteUser);

/**
 * @openapi
 * /users/{id}/reativar:
 *   patch:
 *     summary: Reativar usuário desativado (somente Coordenação)
 *     description: Marca ativo = TRUE para uma conta previamente desativada. Contas anonimizadas pela LGPD não podem ser reativadas.
 *     tags:
 *       - Usuários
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
 *         description: Usuário reativado com sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string }
 *                 data:
 *                   $ref: '#/components/schemas/Usuario'
 *       '400':
 *         description: ID inválido
 *       '401':
 *         description: Não autenticado
 *       '403':
 *         description: Perfil sem permissão
 *       '404':
 *         description: Usuário não encontrado
 *       '409':
 *         description: Conta anonimizada pela LGPD não pode ser reativada
 */
router.patch(
  '/:id/reativar',
  authMiddleware,
  roleMiddleware('COORDENACAO', 'ADMIN'),
  reactivateUser,
);

export default router;
