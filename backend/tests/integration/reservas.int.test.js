import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

const PREFIX = '[teste-integracao-reserva]';
const email = 'teste-reservas@serlabs.invalid';
const labName = `${PREFIX} TI`;
const coordinator = { email: 'coordenacao@serlabs.edu.br', senha: 'coordenacao123' };
const dateOffset = (days) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

let coordinatorToken;
let teacherToken;
let laboratoryId;

async function cleanup() {
  const teachers = await query('SELECT id FROM usuarios WHERE email = ?', [email]);
  for (const teacher of teachers) {
    const reservations = await query('SELECT id FROM reservas WHERE docente_id = ?', [teacher.id]);
    for (const reservation of reservations) {
      await query('DELETE FROM aprovacoes WHERE reserva_id = ?', [reservation.id]);
      await query('DELETE FROM paps WHERE reserva_id = ?', [reservation.id]);
      await query('DELETE FROM reserva_blocos WHERE reserva_id = ?', [reservation.id]);
      await query('DELETE FROM reservas WHERE id = ?', [reservation.id]);
    }
    await query('DELETE FROM usuarios WHERE id = ?', [teacher.id]);
  }
  await query('DELETE FROM laboratorios WHERE nome LIKE ?', [`${PREFIX}%`]);
}

beforeAll(async () => {
  assertIsTestDatabase({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
  });
  await cleanup();
  const login = await request(app).post('/api/users/login').send(coordinator);
  expect(login.status).toBe(200);
  coordinatorToken = login.body.token;

  const createdUser = await request(app)
    .post('/api/users')
    .set('Authorization', `Bearer ${coordinatorToken}`)
    .send({ nome: 'Docente de integração', email, perfil: 'DOCENTE' });
  expect(createdUser.status).toBe(201);
  const teacherLogin = await request(app)
    .post('/api/users/login')
    .send({ email, senha: createdUser.body.tempPassword });
  expect(teacherLogin.status).toBe(200);
  teacherToken = teacherLogin.body.token;

  const laboratory = await request(app)
    .post('/api/laboratorios')
    .set('Authorization', `Bearer ${coordinatorToken}`)
    .send({ area_id: 2, nome: labName, capacidade: 30 });
  expect(laboratory.status).toBe(201);
  laboratoryId = laboratory.body.data.id;
});

afterAll(async () => {
  await cleanup();
  await pool.end();
});

const reserve = (data, start, end) =>
  request(app)
    .post('/api/reservas')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({ laboratorio_id: laboratoryId, datas: [data], hora_inicio: start, hora_fim: end });

describe('Integração: reservas com MySQL real', () => {
  it('aplica o buffer entre dias consecutivos com comparação datetime', async () => {
    const day = dateOffset(7);
    const tomorrow = dateOffset(8);
    expect((await reserve(day, '23:58', '23:59')).status).toBe(201);

    const withinBuffer = await reserve(tomorrow, '00:02', '00:10');
    expect(withinBuffer.status).toBe(409);
    expect(withinBuffer.body.error).toEqual(expect.any(String));
  });

  it('serializa duas solicitações simultâneas para o mesmo laboratório e horário', async () => {
    const simultaneous = await Promise.all([
      reserve(dateOffset(10), '09:00', '10:00'),
      reserve(dateOffset(10), '09:00', '10:00'),
    ]);
    expect(simultaneous.map(({ status }) => status).sort()).toEqual([201, 409]);
  });
});
