import express from 'express';

import { listAreas } from '../controllers/areaController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     Area:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 1
 *         codigo:
 *           type: string
 *           enum: [SAUDE, TI]
 *         nome:
 *           type: string
 *           example: Saúde
 *         antecedencia_min_horas:
 *           type: integer
 *           example: 72
 *         antecedencia_max_dias:
 *           type: integer
 *           nullable: true
 *           example: 15
 *         lotacao_padrao:
 *           type: integer
 *           nullable: true
 *           example: 35
 *         duracao_bloco_min:
 *           type: integer
 *           nullable: true
 *           example: 50
 *         buffer_min:
 *           type: integer
 *           example: 5
 *         max_datas_por_reserva:
 *           type: integer
 *           example: 10
 */

/**
 * @openapi
 * /areas:
 *   get:
 *     summary: Listar áreas e suas regras de reserva
 *     tags:
 *       - Áreas
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Lista de áreas
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Area'
 *       '401':
 *         description: Não autenticado
 */
router.get('/', authMiddleware, listAreas);

export default router;
