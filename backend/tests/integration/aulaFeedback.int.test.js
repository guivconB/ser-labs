import request from 'supertest';
import { DateTime } from 'luxon';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

const identificador = `${Date.now()}_${process.pid}`;
const emailDocente = `docente_aula_${identificador}@teste-aula.serlabs`;
const nomeLaboratorio = `Lab Aula ${identificador}`;

let docenteId;
let tecnicoId;
let coordenadorId;
let laboratorioId;
let areaId;

const reservationIds = [];

const asDocente = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: docenteId, perfil: 'DOCENTE' })}`);
const asTecnico = (req) =>
  req.set(
    'Authorization',
    `Bearer ${tokenFor({ id: tecnicoId, perfil: 'TECNICO', area_id: areaId })}`,
  );
const asCoordenador = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: coordenadorId, perfil: 'COORDENACAO' })}`);

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);

  const [coordenador] = await query(
    "SELECT id FROM usuarios WHERE email = 'coordenacao@serlabs.edu.br'",
  );
  const [area] = await query("SELECT id FROM areas WHERE codigo = 'TI'");
  if (!coordenador || !area) throw new Error('Seed de CoordenaÃ§Ã£o ou Ã¡rea de TI ausente');
  coordenadorId = coordenador.id;
  areaId = area.id;

  const docente = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
    ['Docente Aula IntegraÃ§Ã£o', emailDocente],
  );
  docenteId = docente.insertId;

  const tecnico = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil, area_id)
     VALUES (?, ?, 'hash-de-teste', 'TECNICO', ?)`,
    ['TÃ©cnico Aula IntegraÃ§Ã£o', `tecnico_aula_${identificador}@teste.serlabs`, areaId],
  );
  tecnicoId = tecnico.insertId;

  const laboratorio = await query(
    'INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 30)',
    [areaId, nomeLaboratorio],
  );
  laboratorioId = laboratorio.insertId;
});

afterAll(async () => {
  if (reservationIds.length > 0) {
    const placeholders = reservationIds.map(() => '?').join(', ');
    await query(
      `DELETE FROM feedbacks WHERE reserva_bloco_id IN (SELECT id FROM reserva_blocos WHERE reserva_id IN (${placeholders}))`,
      reservationIds,
    );
    await query(
      `DELETE FROM uso_laboratorio WHERE reserva_bloco_id IN (SELECT id FROM reserva_blocos WHERE reserva_id IN (${placeholders}))`,
      reservationIds,
    );
    await query(`DELETE FROM aprovacoes WHERE reserva_id IN (${placeholders})`, reservationIds);
    await query(`DELETE FROM reservas WHERE id IN (${placeholders})`, reservationIds);
  }
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  if (docenteId) await query('DELETE FROM usuarios WHERE id = ?', [docenteId]);
  if (tecnicoId) await query('DELETE FROM usuarios WHERE id = ?', [tecnicoId]);
  await pool.end();
});

describe('IntegraÃ§Ã£o: ciclo de inÃ­cio/fim de aula e feedbacks no MySQL', () => {
  it('executa ciclo completo: aprovar -> iniciar -> /mine EM_ANDAMENTO -> painel EM_AULA -> finalizar -> painel LIVRE -> feedback -> feedback repetido 409', async () => {
    const hoje = DateTime.now().setZone('America/Maceio').toFormat('yyyy-MM-dd');
    const amanha = DateTime.now()
      .setZone('America/Maceio')
      .plus({ days: 1 })
      .toFormat('yyyy-MM-dd');

    // 1. Criar reserva aprovada diretamente com dois blocos: um para hoje e um para amanhÃ£
    const resInsert = await query(
      `INSERT INTO reservas (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos)
       VALUES (?, ?, 'APROVADA', 'CiÃªncia da ComputaÃ§Ã£o', 'Redes', 25)`,
      [docenteId, laboratorioId],
    );
    const reservaId = resInsert.insertId;
    reservationIds.push(reservaId);

    // Bloco 1: HOJE, horÃ¡rio largo cobrindo o dia (07:00 Ã s 23:00)
    const blocoHojeInsert = await query(
      `INSERT INTO reserva_blocos (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo)
       VALUES (?, ?, ?, '07:00:00', '23:59:59', 1, 25, TRUE)`,
      [reservaId, laboratorioId, hoje],
    );
    const blocoHojeId = blocoHojeInsert.insertId;

    // Bloco 2: AMANHÃƒ
    const blocoAmanhaInsert = await query(
      `INSERT INTO reserva_blocos (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo)
       VALUES (?, ?, ?, '08:00:00', '10:00:00', 1, 25, TRUE)`,
      [reservaId, laboratorioId, amanha],
    );
    const blocoAmanhaId = blocoAmanhaInsert.insertId;

    // 2. Tentar iniciar aula do bloco de AMANHÃƒ deve retornar 409
    const resAmanha = await asDocente(
      request(app).post(`/api/reserva-blocos/${blocoAmanhaId}/inicio`),
    ).expect(409);
    expect(resAmanha.body.error).toMatch(/data agendada/i);

    // 3. Iniciar aula do bloco de HOJE deve ter sucesso (200)
    const resInicio = await asDocente(
      request(app).post(`/api/reserva-blocos/${blocoHojeId}/inicio`),
    ).expect(200);

    expect(resInicio.body.data).toMatchObject({
      bloco_id: blocoHojeId,
      reserva_id: reservaId,
      situacao_aula: 'EM_ANDAMENTO',
    });
    expect(resInicio.body.data.iniciado_em).toBeDefined();

    // 4. Teste de inÃ­cio duplicado / clique duplo: deve retornar 409
    const resInicioDuplicado = await asDocente(
      request(app).post(`/api/reserva-blocos/${blocoHojeId}/inicio`),
    ).expect(409);
    expect(resInicioDuplicado.body.error).toMatch(/jÃ¡ foi iniciada/i);

    // 5. Verificar GET /api/reservations/mine para o docente
    const resMine = await asDocente(
      request(app).get('/api/reservations/mine?periodo=proximas'),
    ).expect(200);
    const itemMine = resMine.body.data.find((item) => item.bloco_id === blocoHojeId);
    expect(itemMine).toBeDefined();
    expect(itemMine.situacao_aula).toBe('EM_ANDAMENTO');
    expect(itemMine.iniciado_em).toBeDefined();
    expect(itemMine.encerrado_em).toBeNull();

    // 6. Verificar painel ao vivo: laboratÃ³rio deve estar EM_AULA
    const resPainelAntes = await asTecnico(
      request(app).get('/api/laboratorios/status-ao-vivo'),
    ).expect(200);
    const statusLabAntes = resPainelAntes.body.data.find(
      (lab) => lab.laboratorio_id === laboratorioId,
    );
    expect(statusLabAntes).toBeDefined();
    expect(statusLabAntes.situacao).toBe('EM_AULA');
    expect(statusLabAntes.docente).toBe('Docente Aula IntegraÃ§Ã£o');

    // 7. Finalizar a aula antes do horÃ¡rio previsto via POST /api/reserva-blocos/:id/fim
    const resFim = await asCoordenador(
      request(app).post(`/api/reserva-blocos/${blocoHojeId}/fim`),
    ).expect(200);
    expect(resFim.body.data).toMatchObject({
      bloco_id: blocoHojeId,
      reserva_id: reservaId,
      situacao_aula: 'FINALIZADA',
    });
    expect(resFim.body.data.encerrado_em).toBeDefined();

    // 8. Tentar finalizar novamente retorna 409
    const resFimDuplicado = await asCoordenador(
      request(app).post(`/api/reserva-blocos/${blocoHojeId}/fim`),
    ).expect(409);
    expect(resFimDuplicado.body.error).toMatch(/jÃ¡ foi finalizada/i);

    // 9. Verificar GET /api/reservations/mine apÃ³s finalizaÃ§Ã£o
    const resMinePosFim = await asDocente(
      request(app).get('/api/reservations/mine?periodo=proximas'),
    ).expect(200);
    const itemMinePosFim = resMinePosFim.body.data.find((item) => item.bloco_id === blocoHojeId);
    expect(itemMinePosFim.situacao_aula).toBe('FINALIZADA');
    expect(itemMinePosFim.encerrado_em).toBeDefined();

    // 10. Painel ao vivo: laboratÃ³rio foi liberado antecipadamente -> LIVRE!
    const resPainelPosFim = await asTecnico(
      request(app).get('/api/laboratorios/status-ao-vivo'),
    ).expect(200);
    const statusLabPosFim = resPainelPosFim.body.data.find(
      (lab) => lab.laboratorio_id === laboratorioId,
    );
    expect(statusLabPosFim).toBeDefined();
    expect(statusLabPosFim.situacao).toBe('LIVRE');
    expect(statusLabPosFim.docente).toBeNull();

    // 11. Enviar feedback para o bloco finalizado via POST /api/feedbacks
    const resFeedback = await asDocente(
      request(app).post('/api/feedbacks').send({
        reserva_bloco_id: blocoHojeId,
        nota: 5,
        comentario: 'LaboratÃ³rio excelente e mÃ¡quinas rÃ¡pidas',
      }),
    ).expect(201);
    expect(resFeedback.body.data).toMatchObject({
      reserva_bloco_id: blocoHojeId,
      nota: 5,
      comentario: 'LaboratÃ³rio excelente e mÃ¡quinas rÃ¡pidas',
    });

    // 12. Feedback repetido do mesmo usuÃ¡rio para o mesmo bloco -> 409
    const resFeedbackRepetido = await asDocente(
      request(app).post('/api/feedbacks').send({
        reserva_bloco_id: blocoHojeId,
        nota: 4,
        comentario: 'Outra nota',
      }),
    ).expect(409);
    expect(resFeedbackRepetido.body.error).toMatch(/jÃ¡ enviou feedback/i);
  });

  it('trata concorrÃªncia com SELECT FOR UPDATE (clique duplo na inicializaÃ§Ã£o)', async () => {
    const hoje = DateTime.now().setZone('America/Maceio').toFormat('yyyy-MM-dd');

    const resInsert = await query(
      `INSERT INTO reservas (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos)
       VALUES (?, ?, 'APROVADA', 'Engenharia', 'Sistemas', 20)`,
      [docenteId, laboratorioId],
    );
    const reservaId = resInsert.insertId;
    reservationIds.push(reservaId);

    const blocoInsert = await query(
      `INSERT INTO reserva_blocos (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo)
       VALUES (?, ?, ?, '07:00:00', '23:59:59', 1, 20, TRUE)`,
      [reservaId, laboratorioId, hoje],
    );
    const blocoId = blocoInsert.insertId;

    // Disparar duas requisiÃ§Ãµes simultÃ¢neas
    const [p1, p2] = await Promise.all([
      asDocente(request(app).post(`/api/reserva-blocos/${blocoId}/inicio`)),
      asDocente(request(app).post(`/api/reserva-blocos/${blocoId}/inicio`)),
    ]);

    const statuses = [p1.status, p2.status].sort();
    expect(statuses).toEqual([200, 409]);
  });
});
