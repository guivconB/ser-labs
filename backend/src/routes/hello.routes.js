import { Router } from 'express';

const router = Router();

/**
 * @swagger
 * /hello:
 *   get:
 *     summary: Rota de teste
 *     description: Retorna uma mensagem de sucesso para verificar se a API está online.
 *     responses:
 *       200:
 *         description: Sucesso
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Hello SERLabs!
 */
router.get('/', (req, res) => {
  res.json({ message: 'Hello SERLabs!' });
});

export default router;
