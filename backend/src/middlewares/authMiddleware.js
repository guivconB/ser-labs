import jwt from 'jsonwebtoken';
import * as userService from '../services/userServices.js';

// Autentica pelo token e confere no banco se a conta continua ativa.
// Conta com senha temporária (must_change_password) só passa nas rotas que liberam isso de forma
// explícita (allowPendingPassword); nas demais responde 403 até a pessoa definir a própria senha.
function createAuthMiddleware({ allowPendingPassword = false } = {}) {
  return async function authenticate(req, res, next) {
    const authorization = req.headers.authorization;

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

      req.user = {
        ...decoded,
        id: Number(user.id),
        perfil: user.perfil,
        area_id: user.area_id,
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
