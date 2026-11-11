import * as userService from '../services/userServices.js';

function isValidUserId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function userSummary(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    perfil: user.perfil,
    ativo: Boolean(Number(user.ativo)),
  };
}

export async function createUser(req, res, next) {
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

    return next(error);
  }
}

export async function loginUser(req, res, next) {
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

    return next(error);
  }
}

// Rota pública. A resposta é sempre a mesma, exista ou não uma conta com o email informado.
export async function forgotPassword(req, res) {
  const { email } = req.body ?? {};

  if (typeof email !== 'string' || !email.trim() || email.length > 160) {
    return res.status(400).json({ error: 'email é obrigatório' });
  }

  await userService.requestPasswordReset(email.trim());

  return res.status(200).json({
    message: 'Se o email estiver cadastrado, enviaremos um link para redefinir a senha',
  });
}

export async function resetPassword(req, res, next) {
  try {
    const { token, nova_senha } = req.body ?? {};

    if (typeof token !== 'string' || !token.trim() || token.length > 200) {
      return res.status(400).json({ error: 'token é obrigatório' });
    }

    if (
      typeof nova_senha !== 'string' ||
      nova_senha.length < userService.SENHA_MIN ||
      Buffer.byteLength(nova_senha) > userService.SENHA_MAX_BYTES
    ) {
      return res.status(400).json({
        error: `nova_senha deve ter entre ${userService.SENHA_MIN} e ${userService.SENHA_MAX_BYTES} caracteres`,
      });
    }

    await userService.resetPassword({ token: token.trim(), novaSenha: nova_senha });

    return res.status(200).json({ message: 'Senha redefinida com sucesso' });
  } catch (error) {
    if (error.code === 'INVALID_RESET_TOKEN') {
      return res.status(400).json({ error: error.message });
    }

    return next(error);
  }
}

export async function listUsers(req, res) {
  const users = await userService.getUsers();

  return res.status(200).json({
    message: 'Lista de usuários retornada com sucesso',
    data: users.map(userSummary),
  });
}

export async function getUser(req, res) {
  const userId = Number(req.params.id);

  if (!isValidUserId(userId)) {
    return res.status(400).json({
      error: 'ID do usuário inválido',
    });
  }

  if (Number(req.user.id) !== userId && req.user.perfil !== 'COORDENACAO') {
    return res.status(403).json({ error: 'Acesso não autorizado' });
  }

  const user = await userService.getUserById(userId);

  if (!user) {
    return res.status(404).json({
      error: 'Usuário não encontrado',
    });
  }

  user.ativo = Boolean(Number(user.ativo));

  return res.status(200).json({
    message: 'Usuário encontrado com sucesso',
    data: user,
  });
}

export async function updateUser(req, res, next) {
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

    user.ativo = Boolean(Number(user.ativo));

    return res.status(200).json({
      message: 'Usuário atualizado com sucesso',
      data: user,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Já existe um usuário com este email',
      });
    }

    return next(error);
  }
}

// Permissão (COORDENACAO) é checada pelo roleMiddleware na rota
export async function deleteUser(req, res) {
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
}
