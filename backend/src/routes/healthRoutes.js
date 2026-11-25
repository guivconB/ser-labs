import { Router } from 'express';
import { query } from '../config/db.js';

const router = Router();

/**
 * @openapi
 * /health:
 *   get:
 *     summary: Healthcheck da API e conectividade com o MySQL
 *     description: Valida se a API está ativa e se a conexão com o banco de dados MySQL responde a SELECT 1.
 *     tags:
 *       - Infraestrutura
 *     responses:
 *       '200':
 *         description: API e banco de dados operacionais
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 database:
 *                   type: string
 *                   example: ok
 *       '503':
 *         description: Falha na conectividade com o banco de dados
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: error
 *                 database:
 *                   type: string
 *                   example: error
 */
router.get('/', async (_req, res) => {
  try {
    await query('SELECT 1');
    return res.status(200).json({ status: 'ok', database: 'ok' });
  } catch {
    return res.status(503).json({ status: 'error', database: 'error' });
  }
});

export default router;
