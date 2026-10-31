import jwt from 'jsonwebtoken';

export function authMiddleware(req, res, next) {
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

    req.user = decoded;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Token inválido ou expirado' });
    }

    console.error('Falha ao validar token de autenticação', error);
    return res.status(500).json({ error: 'Erro interno de autenticação' });
  }
}
