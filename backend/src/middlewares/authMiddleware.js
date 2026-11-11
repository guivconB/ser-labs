import jwt from 'jsonwebtoken';
import * as userService from '../services/userServices.js';

export async function authMiddleware(req, res, next) {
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

    req.user = { ...decoded, id: Number(user.id), perfil: user.perfil, area_id: user.area_id };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Token inválido ou expirado' });
    }

    return next(error);
  }
}
