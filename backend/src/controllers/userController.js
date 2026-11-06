import * as userService from '../services/userServices.js';

function isValidUserId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function respondWithInternalError(res, message, error) {
  console.error(message, error);
  return res.status(500).json({ error: message });
}

function userSummary(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    perfil: user.perfil,
    ativo: user.ativo,
  };
}

export async function createUser(req, res) {
  try {
    const { nome, email, perfil, matricula, curso_vinculado, setor, turno, area_id } =
      req.body ?? {};

    if (!nome || !email || !perfil) {
      return res.status(400).json({
        error: 'nome, email e perfil são obrigatórios',
      });
    }

    if (!userService.PERFIS.includes(perfil)) {
      return res.status(400).json({
        error: `perfil inválido. Valores aceitos: ${userService.PERFIS.join(', ')}`,
      });
    }

    if (turno != null && !userService.TURNOS.includes(turno)) {
      return res.status(400).json({
        error: `turno inválido. Valores aceitos: ${userService.TURNOS.join(', ')}`,
      });
    }

    const result = await userService.createUser({
      nome,
      email,
      perfil,
      matricula,
      curso_vinculado,
      setor,
      turno,
      area_id,
    });

    return res.status(201).json({
      message: 'Conta criada',
      data: {
        id: result.user.id,
        nome: result.user.nome,
        email: result.user.email,
        perfil: result.user.perfil,
      },
      tempPassword: result.tempPassword,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Já existe um usuário com este email ou matrícula',
      });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({
        error: 'area_id não corresponde a nenhuma área cadastrada',
      });
    }

    return respondWithInternalError(res, 'Não foi possível criar a conta', error);
  }
}

export async function loginUser(req, res) {
  try {
    const { email, senha } = req.body ?? {};

    if (!email || !senha) {
      return res.status(400).json({
        error: 'email e senha são obrigatórios',
      });
    }

    const result = await userService.loginUser({
      email,
      senha,
    });

    return res.status(200).json({
      message: 'Login realizado com sucesso',
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    if (error.message === 'Email ou senha inválidos') {
      return res.status(401).json({ error: error.message });
    }

    return respondWithInternalError(res, 'Não foi possível realizar o login', error);
  }
}

export async function listUsers(req, res) {
  try {
    const users = await userService.getUsers();

    return res.status(200).json({
      message: 'Lista de usuários retornada com sucesso',
      data: users,
    });
  } catch (error) {
    return respondWithInternalError(res, 'Não foi possível listar os usuários', error);
  }
}

export async function getUser(req, res) {
  try {
    const userId = Number(req.params.id);

    if (!isValidUserId(userId)) {
      return res.status(400).json({
        error: 'ID do usuário inválido',
      });
    }

    if (Number(req.user.id) !== userId && req.user.perfil !== 'COORDENACAO') {
      return res.status(403).json({ error: 'Acesso nao autorizado' });
    }

    const user = await userService.getUserById(userId);

    if (!user) {
      return res.status(404).json({
        error: 'Usuário não encontrado',
      });
    }

    return res.status(200).json({
      message: 'Usuário encontrado com sucesso',
      data: userSummary(user),
    });
  } catch (error) {
    return respondWithInternalError(res, 'Não foi possível buscar o usuário', error);
  }
}

export async function updateUser(req, res) {
  try {
    const userId = Number(req.params.id);

    if (!isValidUserId(userId)) {
      return res.status(400).json({
        error: 'ID do usuário inválido',
      });
    }

    const { nome, email } = req.body ?? {};

    if (!nome || !email) {
      return res.status(400).json({
        error: 'nome e email são obrigatórios',
      });
    }

    const existingUser = await userService.getUserById(userId);

    if (!existingUser) {
      return res.status(404).json({
        error: 'Usuário não encontrado',
      });
    }

    const user = await userService.updateUser(userId, {
      nome,
      email,
    });

    return res.status(200).json({
      message: 'Usuário atualizado com sucesso',
      data: userSummary(user),
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Já existe um usuário com este email',
      });
    }

    return respondWithInternalError(res, 'Não foi possível atualizar o usuário', error);
  }
}

// Permissão (COORDENACAO) é checada pelo roleMiddleware na rota
export async function deleteUser(req, res) {
  try {
    const userId = Number(req.params.id);

    if (!isValidUserId(userId)) {
      return res.status(400).json({
        error: 'ID do usuário inválido',
      });
    }

    if (Number(req.user.id) === userId) {
      return res.status(403).json({
        error: 'Você não pode desativar a própria conta',
      });
    }

    const deactivated = await userService.deactivateUser(userId);

    if (!deactivated) {
      return res.status(404).json({
        error: 'Usuário não encontrado ou já desativado',
      });
    }

    return res.status(200).json({
      message: 'Usuário desativado com sucesso',
    });
  } catch (error) {
    return respondWithInternalError(res, 'Não foi possível desativar o usuário', error);
  }
}
