import jwt from 'jsonwebtoken';
import * as userModel from '../models/userModel.js';

export async function authMiddleware(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Usuário não autenticado' });
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return res.status(401).json({ error: 'Usuário não autenticado' });
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET não configurado');
    return res.status(500).json({ error: 'Erro interno de autenticação' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded || typeof decoded !== 'object' || !decoded.id || !decoded.perfil) {
      return res.status(401).json({ error: 'Token inválido' });
    }

    const user = await userModel.findActiveById(Number(decoded.id));
    if (!user || !user.ativo) {
      return res.status(401).json({ error: 'Token invalido ou usuario inativo' });
    }

    req.user = { ...decoded, id: Number(user.id), perfil: user.perfil };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Token inválido ou expirado' });
    }

    console.error('Falha ao validar token de autenticação', error);
    return res.status(500).json({ error: 'Erro interno de autenticação' });
  }
}
