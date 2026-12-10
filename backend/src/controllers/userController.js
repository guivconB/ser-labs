import * as userService from '../services/userServices.js';
import { buildAuditDiff, recordAuditLog } from '../services/auditLogService.js';

function isValidUserId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function getScopedUnidadeId(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function userSummary(user) {
  return {
    id: user.id,
    nome: user.nome,
    email: user.email,
    matricula: user.matricula ?? null,
    perfil: user.perfil,
    curso_vinculado: user.curso_vinculado ?? null,
    setor: user.setor ?? null,
    turno: user.turno ?? null,
    area_id: user.area_id ?? null,
    ativo: Boolean(Number(user.ativo)),
    anonimizado: Boolean(user.anonimizado_em),
  };
}

export async function createUser(req, res, next) {
  try {
    const { nome, email, perfil, matricula, curso_vinculado, setor, turno, area_id, unidade_id } =
      req.body ?? {};

    if (!nome || !email || !perfil) {
      return res.status(400).json({
        error: 'nome, email e perfil são obrigatórios',
      });
    }

    // perfil, turno, área e tamanhos são validados em userService.validateUser
    const scopedUnidadeId = getScopedUnidadeId(req);
    let targetUnidadeId = scopedUnidadeId;

    if (unidade_id !== undefined && unidade_id !== null) {
      const parsedUnidadeId =
        typeof unidade_id === 'number'
          ? unidade_id
          : typeof unidade_id === 'string' && /^\s*\d+\s*$/.test(unidade_id)
            ? Number(unidade_id)
            : NaN;

      if (!Number.isSafeInteger(parsedUnidadeId) || parsedUnidadeId <= 0) {
        return res.status(400).json({
          error: 'unidade_id inválido',
        });
      }

      if (parsedUnidadeId !== scopedUnidadeId && req.user?.perfil !== 'ADMIN') {
        const canAccess =
          typeof userService.validateUserUnitAccess === 'function'
            ? await userService.validateUserUnitAccess(Number(req.user.id), parsedUnidadeId)
            : null;
        if (!canAccess || canAccess.perfil !== 'COORDENACAO') {
          return res.status(403).json({
            error: 'Você não possui vínculo de Coordenação com a unidade informada',
          });
        }
      }

      targetUnidadeId = parsedUnidadeId;
    }

    const createPayload = {
      nome,
      email,
      perfil,
      matricula,
      curso_vinculado,
      setor,
      turno,
      area_id,
      unidade_id: targetUnidadeId,
    };

    const result = await userService.createUser(createPayload);

    await recordAuditLog({
      req,
      unidadeId: targetUnidadeId,
      acao: 'CREATE_USER',
      entidade: 'usuarios',
      entidadeId: result.user.id,
      detalhes: { perfil: result.user.perfil },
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
    if (error.code === 'INVALID_EMAIL' || error.code === 'INVALID_USER_DATA') {
      return res.status(400).json({ error: error.message });
    }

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

    await recordAuditLog({
      unidadeId: result.user?.unidade_id ?? null,
      usuarioId: Number(result.user?.id) || null,
      perfil: result.user?.perfil ?? null,
      acao: 'LOGIN_SUCCESS',
      resultado: 'SUCESSO',
      entidade: 'autenticacao',
      entidadeId: Number(result.user?.id) || null,
    });

    return res.status(200).json({
      message: 'Login realizado com sucesso',
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    if (error.message === 'Email ou senha inválidos') {
      const ctx = error.auditContext ?? {};
      await recordAuditLog({
        unidadeId: ctx.unidadeId ?? null,
        usuarioId: ctx.usuarioId ?? null,
        perfil: ctx.perfil ?? null,
        acao: 'LOGIN_FAILED',
        resultado: 'FALHA',
        entidade: 'autenticacao',
        entidadeId: ctx.usuarioId ?? null,
        detalhes: { motivo: ctx.motivo ?? 'CREDENCIAIS_INVALIDAS' },
      });
      return res.status(401).json({ error: error.message });
    }

    return next(error);
  }
}

export async function logoutUser(req, res, next) {
  try {
    const usuarioId = Number(req.user?.id) || null;
    await recordAuditLog({
      req,
      unidadeId: getScopedUnidadeId(req),
      usuarioId,
      acao: 'LOGOUT',
      resultado: 'SUCESSO',
      entidade: 'autenticacao',
      entidadeId: usuarioId,
    });
    return res.status(200).json({ message: 'Logout registrado com sucesso' });
  } catch (error) {
    return next(error);
  }
}

// Troca a própria senha (usada no primeiro acesso, com a senha temporária como senha atual).
// Erros de senha respondem 400, nunca 401: o 401 faz o frontend encerrar a sessão.
export async function changeOwnPassword(req, res, next) {
  try {
    const { senha_atual, senha_nova } = req.body ?? {};

    if (typeof senha_atual !== 'string' || typeof senha_nova !== 'string' || !senha_atual) {
      return res.status(400).json({ error: 'senha_atual e senha_nova são obrigatórias' });
    }

    if (senha_nova.length < userService.SENHA_MIN || senha_nova.length > userService.SENHA_MAX) {
      return res.status(400).json({
        error: `A nova senha deve ter entre ${userService.SENHA_MIN} e ${userService.SENHA_MAX} caracteres`,
      });
    }

    const userId = Number(req.user.id);
    await userService.changePassword(userId, { senha_atual, senha_nova });

    await recordAuditLog({
      req,
      unidadeId: getScopedUnidadeId(req),
      usuarioId: userId,
      acao: 'CHANGE_PASSWORD',
      resultado: 'SUCESSO',
      entidade: 'usuarios',
      entidadeId: userId,
    });

    return res.status(200).json({ message: 'Senha alterada com sucesso' });
  } catch (error) {
    if (error instanceof userService.SenhaInvalidaError) {
      const userId = Number(req.user?.id) || null;
      await recordAuditLog({
        req,
        unidadeId: getScopedUnidadeId(req),
        usuarioId: userId,
        acao: 'CHANGE_PASSWORD',
        resultado: 'FALHA',
        entidade: 'usuarios',
        entidadeId: userId,
        detalhes: {
          motivo: error.message.includes('diferente') ? 'SENHA_IGUAL_ATUAL' : 'SENHA_INCORRETA',
        },
      });
      return res.status(400).json({ error: error.message });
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

  let info = null;
  await userService.requestPasswordReset(email.trim(), {
    onAudit: (ctx) => {
      info = ctx;
    },
  });

  await recordAuditLog({
    unidadeId: info?.unidadeId ?? null,
    usuarioId: info?.usuarioId ?? null,
    perfil: info?.perfil ?? null,
    acao: 'REQUEST_PASSWORD_RESET',
    resultado: 'SUCESSO',
    entidade: 'usuarios',
    entidadeId: info?.usuarioId ?? null,
    detalhes: info
      ? { enviado: Boolean(info.enviado), ...(info.motivo ? { motivo: info.motivo } : {}) }
      : null,
  });

  return res.status(200).json({
    message: 'Se o email estiver cadastrado, enviaremos um link para redefinir a senha',
  });
}

export async function resetPassword(req, res, next) {
  try {
    const { token, senha_nova } = req.body ?? {};

    if (typeof token !== 'string' || !token.trim() || token.length > 200) {
      return res.status(400).json({ error: 'token é obrigatório' });
    }

    // O limite é em bytes porque é assim que o bcrypt conta (acentos ocupam mais de um).
    if (
      typeof senha_nova !== 'string' ||
      senha_nova.length < userService.SENHA_MIN ||
      Buffer.byteLength(senha_nova) > userService.SENHA_MAX
    ) {
      return res.status(400).json({
        error: `A nova senha deve ter entre ${userService.SENHA_MIN} e ${userService.SENHA_MAX} caracteres`,
      });
    }

    const info = await userService.resetPassword({ token: token.trim(), novaSenha: senha_nova });

    await recordAuditLog({
      unidadeId: info?.unidadeId ?? null,
      usuarioId: info?.usuarioId ?? null,
      perfil: info?.perfil ?? null,
      acao: 'RESET_PASSWORD',
      resultado: 'SUCESSO',
      entidade: 'usuarios',
      entidadeId: info?.usuarioId ?? null,
    });

    return res.status(200).json({ message: 'Senha redefinida com sucesso' });
  } catch (error) {
    if (error.code === 'INVALID_RESET_TOKEN') {
      await recordAuditLog({
        acao: 'RESET_PASSWORD',
        resultado: 'FALHA',
        entidade: 'usuarios',
        detalhes: { motivo: 'TOKEN_INVALIDO_OU_EXPIRADO' },
      });
      return res.status(400).json({ error: error.message });
    }

    return next(error);
  }
}

export async function listUsers(req, res) {
  const unidadeId = getScopedUnidadeId(req);
  const users = await userService.getUsers(unidadeId);

  return res.status(200).json({
    message: 'Lista de usuários retornada com sucesso',
    data: users.map(userSummary),
  });
}

function userBelongsToUnit(user, unidadeId) {
  if (!user || unidadeId == null) return true;
  if (Array.isArray(user.unidades) && user.unidades.length > 0) {
    return user.unidades.some((u) => Number(u.id) === Number(unidadeId));
  }
  if (user.unidade_id != null) {
    return Number(user.unidade_id) === Number(unidadeId);
  }
  return true;
}

export async function getUser(req, res) {
  const userId = Number(req.params.id);

  if (!isValidUserId(userId)) {
    return res.status(400).json({
      error: 'ID do usuário inválido',
    });
  }

  const isOwnAccount = Number(req.user.id) === userId;
  const isAdmin = req.user.perfil === 'ADMIN';
  if (!isOwnAccount && !isAdmin && req.user.perfil !== 'COORDENACAO') {
    return res.status(403).json({ error: 'Acesso não autorizado' });
  }

  const unidadeId = getScopedUnidadeId(req);
  const user = await userService.getUserById(userId);

  if (
    !user ||
    (!isOwnAccount && !isAdmin && (user.perfil === 'ADMIN' || !userBelongsToUnit(user, unidadeId)))
  ) {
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

    const { nome, email, perfil, matricula, curso_vinculado, setor, turno, area_id } =
      req.body ?? {};

    if (perfil !== undefined && String(perfil).trim().toUpperCase() === 'ADMIN') {
      return res.status(403).json({
        error: 'Não é permitido atribuir perfil ADMIN pela API',
      });
    }

    if (!nome || !email) {
      return res.status(400).json({
        error: 'nome e email são obrigatórios',
      });
    }

    const isAdmin = req.user.perfil === 'ADMIN';
    const unidadeId = getScopedUnidadeId(req);
    const existingUser = await userService.getUserById(userId);

    if (
      !existingUser ||
      (!isAdmin && (existingUser.perfil === 'ADMIN' || !userBelongsToUnit(existingUser, unidadeId)))
    ) {
      return res.status(404).json({
        error: 'Usuário não encontrado',
      });
    }

    if (existingUser.anonimizado_em != null) {
      return res.status(409).json({
        error: 'Não é possível editar uma conta anonimizada pela LGPD',
      });
    }

    const user = await userService.updateUser(
      userId,
      { nome, email, perfil, matricula, curso_vinculado, setor, turno, area_id },
      {
        unidade_id: unidadeId,
        editorId: Number(req.user?.id) || null,
        timezone: req.user?.timezone,
      },
    );

    user.ativo = Boolean(Number(user.ativo));

    // Nome, e-mail e matrícula são dados pessoais: só entra que mudaram, sem o valor (LGPD).
    await recordAuditLog({
      req,
      unidadeId: user.unidade_id ?? existingUser.unidade_id ?? unidadeId,
      acao: 'UPDATE_USER',
      entidade: 'usuarios',
      entidadeId: userId,
      detalhes: buildAuditDiff(existingUser, user, {
        campos: [
          'nome',
          'email',
          'matricula',
          'perfil',
          'curso_vinculado',
          'setor',
          'turno',
          'area_id',
        ],
        camposComValor: ['perfil', 'curso_vinculado', 'setor', 'turno', 'area_id'],
      }),
    });

    return res.status(200).json({
      message: 'Usuário atualizado com sucesso',
      data: user,
    });
  } catch (error) {
    if (error.code === 'INVALID_EMAIL' || error.code === 'INVALID_USER_DATA') {
      return res.status(400).json({ error: error.message });
    }

    if (error instanceof userService.UsuarioAnonimizadoError) {
      return res.status(409).json({ error: error.message });
    }

    if (error instanceof userService.EdicaoUsuarioConflitoError) {
      return res.status(409).json({
        error: error.message,
        code: error.code,
        ...(error.detalhes ? { detalhes: error.detalhes } : {}),
      });
    }

    if (error.code === 'ER_DUP_ENTRY') {
      const duplicouMatricula = /matricula/i.test(error.message ?? '');
      return res.status(409).json({
        error: duplicouMatricula
          ? 'Já existe um usuário com esta matrícula'
          : 'Já existe um usuário com este email',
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

// Permissão (COORDENACAO ou ADMIN) é checada pelo roleMiddleware na rota
export async function deleteUser(req, res, next) {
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

    const isAdmin = req.user.perfil === 'ADMIN';
    const existingUser =
      typeof userService.getUserById === 'function' ? await userService.getUserById(userId) : null;
    if (existingUser && !isAdmin && existingUser.perfil === 'ADMIN') {
      return res.status(404).json({
        error: 'Usuário não encontrado ou já desativado',
      });
    }

    const unidadeId = getScopedUnidadeId(req);
    if (
      !isAdmin &&
      typeof userService.validateUserUnitAccess === 'function' &&
      userService.hasUnitAccessValidator?.()
    ) {
      const targetLink = await userService.validateUserUnitAccess(userId, unidadeId);
      if (!targetLink) {
        return res.status(404).json({
          error: 'Usuário não encontrado ou já desativado',
        });
      }
    }

    const deactivated = await userService.deactivateUser(userId);

    if (!deactivated) {
      return res.status(404).json({
        error: 'Usuário não encontrado ou já desativado',
      });
    }

    await recordAuditLog({
      req,
      unidadeId,
      acao: 'DEACTIVATE_USER',
      entidade: 'usuarios',
      entidadeId: userId,
    });

    return res.status(200).json({
      message: 'Usuário desativado com sucesso',
    });
  } catch (error) {
    if (error instanceof userService.UltimoAdminError) {
      return res.status(409).json({ error: error.message });
    }
    return next(error);
  }
}

// Permissão (COORDENACAO ou ADMIN) é checada pelo roleMiddleware na rota
export async function reactivateUser(req, res, next) {
  try {
    const userId = Number(req.params.id);

    if (!isValidUserId(userId)) {
      return res.status(400).json({
        error: 'ID do usuário inválido',
      });
    }

    const isAdmin = req.user.perfil === 'ADMIN';
    const unidadeId = isAdmin ? undefined : getScopedUnidadeId(req);
    const user = await userService.reactivateUser(userId, unidadeId, {
      callerPerfil: req.user.perfil,
    });

    if (!user) {
      return res.status(404).json({
        error: 'Usuário não encontrado',
      });
    }

    await recordAuditLog({
      req,
      unidadeId,
      acao: 'REACTIVATE_USER',
      entidade: 'usuarios',
      entidadeId: userId,
    });

    user.ativo = Boolean(Number(user.ativo));

    return res.status(200).json({
      message: 'Usuário reativado com sucesso',
      data: user,
    });
  } catch (error) {
    if (error instanceof userService.UsuarioAnonimizadoError) {
      return res.status(409).json({ error: error.message });
    }

    return next(error);
  }
}

export async function importUsers(req, res, next) {
  try {
    if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
      return res.status(400).json({ error: 'Arquivo CSV obrigatório' });
    }

    const unidadeId = getScopedUnidadeId(req);
    const result = await userService.importUsersFromCsv(req.file.buffer, {
      unidade_id: unidadeId,
    });

    await recordAuditLog({
      req,
      unidadeId,
      acao: 'IMPORT_USERS',
      entidade: 'usuarios',
      detalhes: { criados: result.criados, erros: result.erros.length },
    });

    return res.status(200).json({
      message: 'Importação processada',
      criados: result.criados,
      erros: result.erros,
    });
  } catch (error) {
    if (error.code === 'INVALID_CSV') {
      return res.status(400).json({ error: error.message });
    }

    return next(error);
  }
}

export async function updateOwnProfile(req, res, next) {
  try {
    const body = req.body ?? {};
    const userId = Number(req.user.id);
    const user = await userService.updateOwnProfile(userId, body);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    user.ativo = Boolean(Number(user.ativo));

    const camposPermitidos = ['nome', 'matricula', 'curso_vinculado', 'setor', 'turno'];
    const camposAlterados = camposPermitidos.filter((campo) => Object.hasOwn(body, campo));

    await recordAuditLog({
      req,
      unidadeId: getScopedUnidadeId(req),
      usuarioId: userId,
      acao: 'UPDATE_OWN_PROFILE',
      entidade: 'usuarios',
      entidadeId: userId,
      detalhes: { campos_alterados: camposAlterados },
    });

    return res.status(200).json({
      message: 'Perfil atualizado com sucesso',
      data: user,
    });
  } catch (error) {
    if (error.code === 'INVALID_PROFILE_DATA') {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Matrícula já está em uso por outro usuário' });
    }
    return next(error);
  }
}
