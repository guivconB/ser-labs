import express from 'express';
import { listar, responder, solicitar } from '../controllers/trocaController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { roleMiddleware } from '../middlewares/roleMiddleware.js';

const router = express.Router();

/**
 * @openapi
 * components:
 *   schemas:
 *     HorarioTroca:
 *       type: object
 *       properties:
 *         id: { type: integer, description: 'ID do bloco (reserva_blocos)', example: 70 }
 *         data: { type: string, example: '2026-12-02' }
 *         hora_inicio: { type: string, example: '18:30' }
 *         hora_fim: { type: string, example: '20:10' }
 *         reserva_codigo: { type: string, nullable: true, example: 'TI-2026-00012' }
 *         disciplina: { type: string, nullable: true, example: 'Redes' }
 *     Troca:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 5 }
 *         tipo: { type: string, enum: [MUTUA, CESSAO] }
 *         status: { type: string, enum: [PENDENTE, ACEITA, RECUSADA, CANCELADA, EXPIRADA] }
 *         mensagem: { type: string, nullable: true }
 *         resposta: { type: string, nullable: true }
 *         criado_em: { type: string, example: '2026-11-24 10:00:00' }
 *         respondido_em: { type: string, nullable: true }
 *         solicitante: { type: object, properties: { id: { type: integer }, nome: { type: string } } }
 *         destinatario: { type: object, properties: { id: { type: integer }, nome: { type: string } } }
 *         laboratorio:
 *           type: object
 *           properties:
 *             id: { type: integer }
 *             nome: { type: string }
 *             area: { type: string, enum: [SAUDE, TI] }
 *         bloco_alvo: { $ref: '#/components/schemas/HorarioTroca' }
 *         bloco_oferecido:
 *           allOf: [{ $ref: '#/components/schemas/HorarioTroca' }]
 *           nullable: true
 *         dados_cessao:
 *           type: object
 *           nullable: true
 *           properties:
 *             curso: { type: string }
 *             disciplina: { type: string, nullable: true }
 *             qtd_alunos: { type: integer }
 *             pap_codigo: { type: string, nullable: true }
 *         reserva_criada_id: { type: integer, nullable: true }
 *
 * /trocas:
 *   post:
 *     summary: Pedir o horário aprovado de outro professor (somente Docente)
 *     description: |
 *       Com `bloco_oferecido_id` é uma troca MUTUA: o bloco oferecido precisa ser seu, aprovado e no
 *       mesmo laboratório, e os dois trocam data e hora quando o outro aceitar. Sem ele é uma CESSAO:
 *       informe curso e qtd_alunos (e, em Saúde, disciplina e pap_codigo); se aceita, o bloco passa
 *       para uma reserva nova sua, já aprovada. Os dois horários precisam começar depois da
 *       antecedência mínima da área (72 h). Não precisa de aprovação do Técnico.
 *     tags: [Trocas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [bloco_alvo_id]
 *             properties:
 *               bloco_alvo_id: { type: integer, example: 70 }
 *               bloco_oferecido_id: { type: integer, nullable: true, example: 81 }
 *               mensagem: { type: string, maxLength: 500 }
 *               curso: { type: string, description: 'Só CESSAO' }
 *               disciplina: { type: string, description: 'Só CESSAO; obrigatória em Saúde' }
 *               qtd_alunos: { type: integer, description: 'Só CESSAO' }
 *               pap_codigo: { type: string, description: 'Só CESSAO; obrigatório em Saúde' }
 *     responses:
 *       '201':
 *         description: Pedido criado (status PENDENTE)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Pedido de troca enviado' }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id: { type: integer, example: 11 }
 *                     tipo: { type: string, enum: [MUTUA, CESSAO] }
 *                     status: { type: string, enum: [PENDENTE] }
 *       '400':
 *         description: Dados inválidos ou horário que já é seu
 *       '403':
 *         description: Perfil sem permissão ou bloco oferecido de outra pessoa
 *       '404':
 *         description: Horário não encontrado
 *       '409':
 *         description: Horário não aprovado, dentro das 72 h ou pedido repetido
 *   get:
 *     summary: Listar pedidos de troca recebidos ou enviados (somente Docente)
 *     description: Pedidos pendentes cujo horário entrou nas 72 h passam para EXPIRADA antes da lista.
 *     tags: [Trocas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: tipo
 *         schema:
 *           type: string
 *           enum: [recebidas, enviadas]
 *           default: recebidas
 *     responses:
 *       '200':
 *         description: Pedidos, pendentes primeiro e depois os mais novos (até 100)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Pedidos de troca' }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Troca' }
 *       '400':
 *         description: tipo inválido
 *
 * /trocas/{id}:
 *   patch:
 *     summary: Aceitar, recusar ou cancelar um pedido de troca (somente Docente)
 *     description: |
 *       ACEITAR e RECUSAR são do professor que recebeu o pedido; CANCELAR é de quem pediu.
 *       Ao aceitar, a troca é aplicada na hora, numa transação, e os outros pedidos pendentes com os
 *       mesmos horários são cancelados.
 *     tags: [Trocas]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [acao]
 *             properties:
 *               acao: { type: string, enum: [ACEITAR, RECUSAR, CANCELAR] }
 *               resposta: { type: string, maxLength: 500 }
 *     responses:
 *       '200':
 *         description: Pedido atualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string, example: 'Pedido de troca atualizado' }
 *                 data: { $ref: '#/components/schemas/Troca' }
 *       '400':
 *         description: Ação inválida
 *       '403':
 *         description: Ação de outra pessoa
 *       '404':
 *         description: Pedido não encontrado
 *       '409':
 *         description: Pedido já respondido ou expirado, horário mudou, dentro das 72 h ou conflito
 */
router.post('/', authMiddleware, roleMiddleware('DOCENTE'), solicitar);
router.get('/', authMiddleware, roleMiddleware('DOCENTE'), listar);
router.patch('/:id', authMiddleware, roleMiddleware('DOCENTE'), responder);

export default router;
