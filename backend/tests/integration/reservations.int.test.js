import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { findNotificationDataById } from '../../src/models/reservationModel.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

const identificador = `${Date.now()}_${process.pid}`;
const emailDocente = `reserva_${identificador}@teste-integracao.serlabs`;
const nomeLaboratorio = `Lab Reserva ${identificador}`;

let docenteId;
let coordenadorId;
let laboratorioId;
const reservationIds = [];

const asDocente = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: docenteId, perfil: 'DOCENTE' })}`);
const asCoordenador = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: coordenadorId, perfil: 'COORDENACAO' })}`);

function futureDate(daysAhead = 6) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function payload(start, end, qtdAlunos = 36) {
  return {
    laboratorio_id: laboratorioId,
    curso: 'Enfermagem',
    disciplina: 'Anatomia',
    qtd_alunos: qtdAlunos,
    pap: { codigo: `PAP-${identificador}` },
    horarios: [{ data: futureDate(), hora_inicio: start, hora_fim: end }],
  };
}

async function createReservation(start, end, qtdAlunos) {
  const response = await asDocente(request(app).post('/api/reservations'))
    .send(payload(start, end, qtdAlunos))
    .expect(201);
  reservationIds.push(response.body.data.id);
  return response.body.data.id;
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);
  const [coordenador] = await query(
    "SELECT id FROM usuarios WHERE email = 'coordenacao@serlabs.edu.br'",
  );
  const [area] = await query("SELECT id FROM areas WHERE codigo = 'SAUDE'");
  if (!coordenador || !area) throw new Error('Seed de Coordenação ou área de Saúde ausente');
  coordenadorId = coordenador.id;

  const docente = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
    ['Docente reserva integração', emailDocente],
  );
  docenteId = docente.insertId;

  const laboratorio = await query(
    'INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 40)',
    [area.id, nomeLaboratorio],
  );
  laboratorioId = laboratorio.insertId;
});

afterAll(async () => {
  if (reservationIds.length > 0) {
    const placeholders = reservationIds.map(() => '?').join(', ');
    await query(`DELETE FROM aprovacoes WHERE reserva_id IN (${placeholders})`, reservationIds);
    await query(`DELETE FROM reservas WHERE id IN (${placeholders})`, reservationIds);
  }
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  if (docenteId) await query('DELETE FROM usuarios WHERE id = ?', [docenteId]);
  await pool.end();
});

describe('Integração: ciclo de aprovação de reservas no MySQL', () => {
  it('só bloqueia o horário ao aprovar e registra rejeições sem ativar blocos', async () => {
    const firstId = await createReservation('08:00', '08:50', 80);
    let rows = await query('SELECT status FROM reservas WHERE id = ?', [firstId]);
    let blocks = await query(
      'SELECT grupo, qtd_alunos, hora_inicio, hora_fim, ativo FROM reserva_blocos WHERE reserva_id = ? ORDER BY grupo',
      [firstId],
    );

    expect(rows[0].status).toBe('PENDENTE');
    expect(blocks).toEqual([
      expect.objectContaining({
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: '08:00:00',
        hora_fim: '08:50:00',
        ativo: 0,
      }),
      expect.objectContaining({
        grupo: 2,
        qtd_alunos: 35,
        hora_inicio: '08:55:00',
        hora_fim: '09:45:00',
        ativo: 0,
      }),
      expect.objectContaining({
        grupo: 3,
        qtd_alunos: 10,
        hora_inicio: '09:50:00',
        hora_fim: '10:40:00',
        ativo: 0,
      }),
    ]);

    await asCoordenador(request(app).patch(`/api/reservations/${firstId}/approve`)).expect(200);
    rows = await query('SELECT status FROM reservas WHERE id = ?', [firstId]);
    blocks = await query('SELECT ativo FROM reserva_blocos WHERE reserva_id = ?', [firstId]);
    expect(rows[0].status).toBe('APROVADA');
    expect(blocks.map((block) => block.ativo)).toEqual([1, 1, 1]);

    const conflictingId = await createReservation('08:54', '09:00');
    await asCoordenador(request(app).patch(`/api/reservations/${conflictingId}/approve`)).expect(
      409,
    );

    rows = await query('SELECT status FROM reservas WHERE id = ?', [conflictingId]);
    blocks = await query('SELECT ativo FROM reserva_blocos WHERE reserva_id = ?', [conflictingId]);
    expect(rows[0].status).toBe('PENDENTE');
    expect(blocks.map((block) => block.ativo)).toEqual([0, 0]);

    const rejectedId = await createReservation('13:00', '14:00');
    await asCoordenador(request(app).patch(`/api/reservations/${rejectedId}/reject`))
      .send({ justificativa: 'Solicitação rejeitada no teste' })
      .expect(200);

    rows = await query('SELECT status FROM reservas WHERE id = ?', [rejectedId]);
    blocks = await query('SELECT ativo FROM reserva_blocos WHERE reserva_id = ?', [rejectedId]);
    const decisions = await query(
      'SELECT avaliador_id, decisao, justificativa FROM aprovacoes WHERE reserva_id = ?',
      [rejectedId],
    );
    expect(rows[0].status).toBe('REJEITADA');
    expect(blocks.map((block) => block.ativo)).toEqual([0, 0]);
    expect(decisions[0]).toMatchObject({
      avaliador_id: coordenadorId,
      decisao: 'REJEITADA',
      justificativa: 'Solicitação rejeitada no teste',
    });
  });

  it('reúne os dados do email da reserva: docente, laboratório, blocos e justificativa', async () => {
    const id = await createReservation('15:00', '15:50', 36);
    await asCoordenador(request(app).patch(`/api/reservations/${id}/reject`))
      .send({ justificativa: 'Laboratório em manutenção' })
      .expect(200);

    await expect(findNotificationDataById(id)).resolves.toEqual({
      id,
      status: 'REJEITADA',
      docente_id: docenteId,
      curso: 'Enfermagem',
      disciplina: 'Anatomia',
      docente_nome: 'Docente reserva integração',
      docente_email: emailDocente,
      laboratorio_nome: nomeLaboratorio,
      laboratorio_localizacao: null,
      justificativa: 'Laboratório em manutenção',
      blocos: [
        { data: futureDate(), hora_inicio: '15:00', hora_fim: '15:50', grupo: 1 },
        { data: futureDate(), hora_inicio: '15:55', hora_fim: '16:45', grupo: 2 },
      ],
    });
    await expect(findNotificationDataById(4_000_000_000)).resolves.toBeNull();
  });
});
