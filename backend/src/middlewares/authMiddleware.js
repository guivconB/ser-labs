import jwt from 'jsonwebtoken';
import * as userService from '../services/userServices.js';

function parseRequestedUnitHeader(headers = {}) {
  const raw = headers['x-unidade-id'] ?? headers['X-Unidade-Id'];
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { hasHeader: false, unidadeId: null };
  }
  const value = Number(String(raw).trim());
  if (!Number.isSafeInteger(value) || value <= 0) {
    return { hasHeader: true, invalid: true, unidadeId: null };
  }
  return { hasHeader: true, invalid: false, unidadeId: value };
}

// Autentica pelo token e confere no banco se a conta continua ativa.
// Conta com senha temporária (must_change_password) só passa nas rotas que liberam isso de forma
// explícita (allowPendingPassword); nas demais responde 403 até a pessoa definir a própria senha.
// Também resolve e valida o tenant (unidade_id) pelo header X-Unidade-Id ou pelo vínculo padrão.
function createAuthMiddleware({ allowPendingPassword = false } = {}) {
  return async function authenticate(req, res, next) {
    const authorization = req.headers?.authorization;

    if (!authorization?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    // Falha de configuração segue para o handler central, que registra o erro e responde 500.
    if (!process.env.JWT_SECRET) {
      return next(new Error('JWT_SECRET não configurado'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (
        !decoded ||
        typeof decoded !== 'object' ||
        !Number.isSafeInteger(decoded.id) ||
        decoded.id <= 0 ||
        !decoded.perfil
      ) {
        return res.status(401).json({ error: 'Token inválido' });
      }

      const user = await userService.validateActiveUser(decoded.id);
      if (!user) {
        return res.status(401).json({ error: 'Token inválido ou usuário inativo' });
      }

      const mustChangePassword = Boolean(Number(user.must_change_password));

      if (mustChangePassword && !allowPendingPassword) {
        return res.status(403).json({
          error: 'Defina sua senha para continuar',
          code: 'PASSWORD_CHANGE_REQUIRED',
        });
      }

      const headerUnit = parseRequestedUnitHeader(req.headers);
      if (headerUnit.invalid) {
        return res.status(400).json({ error: 'Header X-Unidade-Id inválido' });
      }

      const defaultUnitId = Number(user.unidade_id) || Number(decoded.unidade_id) || 1;
      const activeUnitId = headerUnit.hasHeader ? headerUnit.unidadeId : defaultUnitId;
      let activePerfil = user.perfil;
      let activeAreaId = user.area_id;
      let activeTimezone = user.timezone ?? undefined;

      if (user.perfil === 'ADMIN') {
        if (headerUnit.hasHeader && typeof userService.validateAdminUnitAccess === 'function') {
          const activeUnit = await userService.validateAdminUnitAccess(activeUnitId);
          if (!activeUnit) {
            return res.status(403).json({
              error: 'Unidade selecionada não encontrada ou inativa',
            });
          }
          activeTimezone = activeUnit.timezone ?? activeTimezone;
        }
      } else {
        const canValidateUnit =
          typeof userService.validateUserUnitAccess === 'function' &&
          (typeof userService.hasUnitAccessValidator !== 'function' ||
            userService.hasUnitAccessValidator());

        if (!headerUnit.hasHeader && user.vinculo_ativo !== undefined) {
          if (Number(user.vinculo_ativo) !== 1) {
            return res.status(403).json({
              error: 'Você não possui vínculo ativo com a unidade selecionada',
            });
          }
        } else if (
          headerUnit.hasHeader ||
          (canValidateUnit && user.vinculo_ativo === undefined && user.timezone === undefined)
        ) {
          if (canValidateUnit) {
            const link = await userService.validateUserUnitAccess(Number(user.id), activeUnitId);
            if (!link) {
              return res.status(403).json({
                error: 'Você não possui vínculo ativo com a unidade selecionada',
              });
            }
            activePerfil = link.perfil ?? activePerfil;
            activeAreaId = link.area_id !== undefined ? link.area_id : activeAreaId;
            activeTimezone = link.timezone ?? activeTimezone;
          } else if (user.unidade_id != null && Number(user.unidade_id) !== activeUnitId) {
            return res.status(403).json({
              error: 'Você não possui vínculo ativo com a unidade selecionada',
            });
          }
        }
      }

      req.unidadeId = activeUnitId;
      req.hasUnidadeHeader = headerUnit.hasHeader;
      req.user = {
        ...decoded,
        id: Number(user.id),
        perfil: activePerfil,
        area_id: activeAreaId,
        unidade_id: activeUnitId,
        ...(activeTimezone ? { timezone: activeTimezone } : {}),
        must_change_password: mustChangePassword,
      };
      return next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        return res.status(401).json({ error: 'Token inválido ou expirado' });
      }

      return next(error);
    }
  };
}

export const authMiddleware = createAuthMiddleware();

// Só para a rota em que a própria pessoa troca a senha temporária
export const authMiddlewareAllowPendingPassword = createAuthMiddleware({
  allowPendingPassword: true,
});
