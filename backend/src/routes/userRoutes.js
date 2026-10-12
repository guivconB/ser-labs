import express from 'express';

import {
  createUser,
  loginUser,
  listUsers,
  getUser,
  updateUser,
  deleteUser
} from '../controllers/userController.js';

import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();


router.post('/login', loginUser);
router.post('/', createUser);
router.get('/', listUsers);
router.get('/:id', getUser);
router.put('/:id', updateUser);

router.delete(
  '/:id',
  authMiddleware,
  roleMiddleware('ADM'),
  deleteUser
);

// Documentação Swagger da rota
/**
 * @openapi
 * /api/users:
 *   post:
 *     summary: Criar um usuário
 *     tags:
 *       - Usuários
 *     responses:
 *       '201':
 *         description: Usuário criado com sucesso
 *       '400':
 *         description: Dados inválidos
 * 
 * 
 *  /api/users/login:
 *   post:
 *     summary: Login de Usuário
 *     tags:
 *       - Usuários, Login
 *     responses:
 *       '201':
 *         description: Usuário logado com sucesso
 *       '400':
 *         description: Dados inválidos
 * 
 * 
 *  /api/users:
 *   get:
 *     summary: Listar usuários
 *     tags:
 *       - Usuários, Listagem
 *     responses:
 *       '201':
 *         description: Usuários listados
 *       '400':
 *         description: Lista de usuários não encontrada.
 * 
 *  /api/users/:id:
 *   get:
 *     summary: Listar usuário por id específico
 *     tags:
 *       - Usuários, Listagem
 *     responses:
 *       '201':
 *         description: Usuário encontrado com sucesso
 *       '400':
 *         description: Usuário não encontrado
 * 
 *  /api/users:
 *   put:
 *     summary: Editar informações de usuário
 *     tags:
 *       - Usuários, Editar
 *     responses:
 *       '201':
 *         description: Informações editadas com sucesso
 *       '400':
 *         description: Falha ao editar informações
 * 
 *  *  /api/users/:id:
 *   delete:
 *     summary: Deletar usuário pelo id
 *     tags:
 *       - Usuários, Deletar
 *     responses:
 *       '201':
 *         description: Usuário deletado com sucesso
 *       '400':
 *         description: Erro ao deletar usuário
 */

// Rota real da aplicação

export default router;