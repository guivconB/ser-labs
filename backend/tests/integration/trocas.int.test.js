import request from 'supertest';
import { DateTime } from 'luxon';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// Troca de horário contra o MySQL real: troca mútua, cessão, expiração e pedido repetido.

const identificador = `${Date.now()}_${process.pid}`;
const hoje = DateTime.now().setZone('America/Maceio').startOf('day');
const dia = (n) => hoje.plus({ days: n }).toISODate();

let solicitanteId;
let destinatarioId;
let laboratorioId;
const reservaIds = [];

const como = (id) => (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id, perfil: 'DOCENTE' })}`);
let comoSolicitante;
let comoDestinatario;

async function criarReservaAprovada(docenteId, data, inicio, fim) {
  const reserva = await query(
    `INSERT INTO reservas (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos)
     VALUES (?, ?, 'APROVADA', 'Sistemas', 'Redes', 20)`,
    [docenteId, laboratorioId],
  );
  reservaIds.push(reserva.insertId);
  const blocoRes = await query(
    `INSERT INTO reserva_blocos (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo)
     VALUES (?, ?, ?, ?, ?, 1, 20, TRUE)`,
    [reserva.insertId, laboratorioId, data, inicio, fim],
  );
  return { reservaId: reserva.insertId, blocoId: blocoRes.insertId };
}

async function horarioDoBloco(blocoId) {
  const [linha] = await query(
    `SELECT reserva_id, DATE_FORMAT(data, '%Y-%m-%d') AS data,
       TIME_FORMAT(hora_inicio, '%H:%i') AS hora_inicio
     FROM reserva_blocos WHERE id = ?`,
    [blocoId],
  );
  return linha;
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  const [area] = await query("SELECT id FROM areas WHERE codigo = 'TI'");

  solicitanteId = (
    await query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
      [`Docente Pede ${identificador}`, `pede_${identificador}@teste-trocas.serlabs`],
    )
  ).insertId;
  destinatarioId = (
    await query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
      [`Docente Recebe ${identificador}`, `recebe_${identificador}@teste-trocas.serlabs`],
    )
  ).insertId;
  laboratorioId = (
    await query('INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 30)', [
      area.id,
      `Lab Trocas ${identificador}`,
    ])
  ).insertId;

  comoSolicitante = como(solicitanteId);
  comoDestinatario = como(destinatarioId);
});

afterAll(async () => {
  await query(
    'DELETE FROM solicitacoes_troca WHERE solicitante_id IN (?, ?) OR destinatario_id IN (?, ?)',
    [solicitanteId, destinatarioId, solicitanteId, destinatarioId],
  );
  const [novas] = await Promise.all([
    query('SELECT id FROM reservas WHERE laboratorio_id = ?', [laboratorioId]),
  ]);
  const ids = [...new Set([...reservaIds, ...novas.map((linha) => linha.id)])];
  if (ids.length > 0) {
    await query(`DELETE FROM reservas WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
  }
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  await query('DELETE FROM usuarios WHERE id IN (?, ?)', [solicitanteId, destinatarioId]);
  await pool.end();
});

describe('Integração: troca de horário', () => {
  it('troca mútua: os dois blocos trocam data e hora e o histórico guarda os horários originais', async () => {
    const alvo = await criarReservaAprovada(destinatarioId, dia(10), '18:30', '20:10');
    const oferecido = await criarReservaAprovada(solicitanteId, dia(11), '07:30', '09:10');

    const criado = await comoSolicitante(
      request(app)
        .post('/api/trocas')
        .send({ bloco_alvo_id: alvo.blocoId, bloco_oferecido_id: oferecido.blocoId }),
    ).expect(201);
    expect(criado.body.data).toMatchObject({ tipo: 'MUTUA', status: 'PENDENTE' });

    await comoSolicitante(
      request(app)
        .post('/api/trocas')
        .send({ bloco_alvo_id: alvo.blocoId, bloco_oferecido_id: oferecido.blocoId }),
    ).expect(409);

    const recebidas = await comoDestinatario(request(app).get('/api/trocas')).expect(200);
    const pedido = recebidas.body.data.find((item) => item.id === criado.body.data.id);
    expect(pedido).toMatchObject({
      status: 'PENDENTE',
      solicitante: { id: solicitanteId },
      bloco_alvo: { id: alvo.blocoId, data: dia(10), hora_inicio: '18:30' },
      bloco_oferecido: { id: oferecido.blocoId, data: dia(11), hora_inicio: '07:30' },
    });

    // Quem pediu não pode aceitar o próprio pedido
    await comoSolicitante(
      request(app).patch(`/api/trocas/${pedido.id}`).send({ acao: 'ACEITAR' }),
    ).expect(403);

    const aceito = await comoDestinatario(
      request(app).patch(`/api/trocas/${pedido.id}`).send({ acao: 'ACEITAR', resposta: 'Fechado' }),
    ).expect(200);
    expect(aceito.body.data).toMatchObject({ status: 'ACEITA', resposta: 'Fechado' });
    // O pedido continua mostrando os horários de quando foi feito
    expect(aceito.body.data.bloco_alvo).toMatchObject({ data: dia(10), hora_inicio: '18:30' });

    expect(await horarioDoBloco(alvo.blocoId)).toEqual({
      reserva_id: alvo.reservaId,
      data: dia(11),
      hora_inicio: '07:30',
    });
    expect(await horarioDoBloco(oferecido.blocoId)).toEqual({
      reserva_id: oferecido.reservaId,
      data: dia(10),
      hora_inicio: '18:30',
    });

    await comoDestinatario(
      request(app).patch(`/api/trocas/${pedido.id}`).send({ acao: 'RECUSAR' }),
    ).expect(409);
  });

  it('cessão: o bloco vai para uma reserva nova e aprovada de quem pediu', async () => {
    const alvo = await criarReservaAprovada(destinatarioId, dia(12), '13:00', '14:40');

    const criado = await comoSolicitante(
      request(app)
        .post('/api/trocas')
        .send({ bloco_alvo_id: alvo.blocoId, curso: 'Engenharia', qtd_alunos: 15 }),
    ).expect(201);
    expect(criado.body.data.tipo).toBe('CESSAO');

    const aceito = await comoDestinatario(
      request(app).patch(`/api/trocas/${criado.body.data.id}`).send({ acao: 'ACEITAR' }),
    ).expect(200);
    const novaReservaId = aceito.body.data.reserva_criada_id;
    expect(novaReservaId).toEqual(expect.any(Number));

    const [nova] = await query(
      'SELECT docente_id, status, curso, qtd_alunos, codigo FROM reservas WHERE id = ?',
      [novaReservaId],
    );
    expect(nova).toMatchObject({
      docente_id: solicitanteId,
      status: 'APROVADA',
      curso: 'Engenharia',
      qtd_alunos: 15,
    });
    expect(nova.codigo).toMatch(/^TI-\d{4}-\d{5}$/);
    expect((await horarioDoBloco(alvo.blocoId)).reserva_id).toBe(novaReservaId);

    const [original] = await query('SELECT status FROM reservas WHERE id = ?', [alvo.reservaId]);
    expect(original.status).toBe('CANCELADA');

    const enviadas = await comoSolicitante(request(app).get('/api/trocas?tipo=enviadas')).expect(
      200,
    );
    expect(enviadas.body.data.find((item) => item.id === criado.body.data.id)).toMatchObject({
      status: 'ACEITA',
      dados_cessao: { curso: 'Engenharia', qtd_alunos: 15 },
    });
  });

  it('pedido cujo horário entrou nas 72 h expira ao listar e não pode mais ser aceito', async () => {
    const alvo = await criarReservaAprovada(destinatarioId, dia(2), '08:00', '09:00');
    const inserido = await query(
      `INSERT INTO solicitacoes_troca
         (tipo, solicitante_id, destinatario_id, laboratorio_id, bloco_alvo_id,
          alvo_data, alvo_hora_inicio, alvo_hora_fim, curso, qtd_alunos)
       VALUES ('CESSAO', ?, ?, ?, ?, ?, '08:00', '09:00', 'Sistemas', 10)`,
      [solicitanteId, destinatarioId, laboratorioId, alvo.blocoId, dia(2)],
    );

    const recebidas = await comoDestinatario(request(app).get('/api/trocas')).expect(200);
    expect(recebidas.body.data.find((item) => item.id === inserido.insertId)?.status).toBe(
      'EXPIRADA',
    );

    await comoDestinatario(
      request(app).patch(`/api/trocas/${inserido.insertId}`).send({ acao: 'ACEITAR' }),
    ).expect(409);

    // E nem dá para pedir um horário que já está dentro das 72 h
    await comoSolicitante(
      request(app)
        .post('/api/trocas')
        .send({ bloco_alvo_id: alvo.blocoId, curso: 'X', qtd_alunos: 1 }),
    ).expect(409);
  });
});
