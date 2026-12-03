import bcrypt from 'bcrypt';
import { DateTime } from 'luxon';
import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { findNotificationDataById } from '../../src/models/reservationModel.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// LGPD contra o MySQL real: consentimento, exportação dos dados do titular e anonimização.
// Na anonimização, confere no banco o que a conta apagada deixa para trás (e o que não deixa).

const identificador = `${Date.now()}_${process.pid}`;
const SENHA = 'Senha@Forte123';
const emailTitular = `titular_lgpd_${identificador}@teste-lgpd.serlabs`;

let titularId;
let outroDocenteId;
let laboratorioId;
const reservaIds = [];

const hoje = DateTime.now().setZone('America/Maceio').startOf('day');
const dia = (offset) => hoje.plus({ days: offset }).toFormat('yyyy-MM-dd');

const comoTitular = (req) =>
  req.set('Authorization', `Bearer ${tokenFor({ id: titularId, perfil: 'DOCENTE' })}`);

async function criarReserva(docenteId, status, blocos) {
  const reserva = await query(
    `INSERT INTO reservas (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos)
     VALUES (?, ?, ?, 'Enfermagem', 'Anatomia', 20)`,
    [docenteId, laboratorioId, status],
  );
  reservaIds.push(reserva.insertId);
  const blocoIds = [];
  for (const [data, inicio, fim] of blocos) {
    const bloco = await query(
      `INSERT INTO reserva_blocos (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, ativo)
       VALUES (?, ?, ?, ?, ?, 1, TRUE)`,
      [reserva.insertId, laboratorioId, data, inicio, fim],
    );
    blocoIds.push(bloco.insertId);
  }
  return { id: reserva.insertId, blocoIds };
}

async function estado(reserva) {
  const [linha] = await query('SELECT status FROM reservas WHERE id = ?', [reserva.id]);
  const blocos = await query(
    'SELECT id, ativo FROM reserva_blocos WHERE reserva_id = ? ORDER BY id',
    [reserva.id],
  );
  return { status: linha.status, ativos: blocos.map((b) => Boolean(Number(b.ativo))) };
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);

  const [area] = await query("SELECT id FROM areas WHERE codigo = 'SAUDE'");
  if (!area) throw new Error('Seed da área de Saúde ausente');

  const titular = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, matricula, perfil, curso_vinculado)
     VALUES ('Titular LGPD', ?, ?, ?, 'DOCENTE', 'Enfermagem')`,
    [emailTitular, await bcrypt.hash(SENHA, 4), `LGPD${identificador}`.slice(0, 30)],
  );
  titularId = titular.insertId;

  const outro = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES ('Outro Docente LGPD', ?, 'hash-de-teste', 'DOCENTE')`,
    [`outro_lgpd_${identificador}@teste-lgpd.serlabs`],
  );
  outroDocenteId = outro.insertId;

  const laboratorio = await query(
    'INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 30)',
    [area.id, `Lab LGPD ${identificador}`],
  );
  laboratorioId = laboratorio.insertId;
});

afterAll(async () => {
  if (reservaIds.length > 0) {
    const marcadores = reservaIds.map(() => '?').join(', ');
    await query(`DELETE FROM aprovacoes WHERE reserva_id IN (${marcadores})`, reservaIds);
    await query(
      `DELETE FROM notification_outbox WHERE reservation_id IN (${marcadores})`,
      reservaIds,
    );
    await query(`DELETE FROM reservas WHERE id IN (${marcadores})`, reservaIds);
  }
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  for (const id of [titularId, outroDocenteId].filter(Boolean)) {
    await query("DELETE FROM audit_logs WHERE entidade = 'usuarios' AND entidade_id = ?", [id]);
    await query('DELETE FROM usuarios WHERE id = ?', [id]);
  }
  await pool.end();
});

describe('Integração: LGPD no MySQL', () => {
  it('registra o consentimento mesmo com a senha temporária pendente, com IP e navegador', async () => {
    await query('UPDATE usuarios SET must_change_password = TRUE WHERE id = ?', [titularId]);

    const res = await comoTitular(request(app).post('/api/lgpd/consentimentos'))
      .set('User-Agent', 'NavegadorDeTeste/1.0')
      .send({ aceito: true })
      .expect(201);

    expect(res.body.data.map((c) => c.tipo).sort()).toEqual(['POLITICA_PRIVACIDADE', 'TERMOS_USO']);
    const linhas = await query(
      'SELECT tipo, versao, aceito, ip_origem, user_agent FROM consentimentos_lgpd WHERE usuario_id = ?',
      [titularId],
    );
    expect(linhas).toHaveLength(2);
    for (const linha of linhas) {
      expect(Boolean(Number(linha.aceito))).toBe(true);
      expect(linha.versao).toBe('1.0');
      expect(linha.ip_origem).toEqual(expect.any(String));
      expect(linha.user_agent).toBe('NavegadorDeTeste/1.0');
    }

    // Sem trocar a senha, o resto continua bloqueado.
    const bloqueado = await comoTitular(request(app).get('/api/lgpd/meus-dados')).expect(403);
    expect(bloqueado.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
    await query('UPDATE usuarios SET must_change_password = FALSE WHERE id = ?', [titularId]);
  });

  it('não registra consentimento sem aceite explícito nem com tipo desconhecido', async () => {
    await comoTitular(request(app).post('/api/lgpd/consentimentos')).send({}).expect(400);
    await comoTitular(request(app).post('/api/lgpd/consentimentos'))
      .send({ aceito: true, tipos: ['MARKETING'] })
      .expect(400);

    const [{ total }] = await query(
      'SELECT COUNT(*) AS total FROM consentimentos_lgpd WHERE usuario_id = ?',
      [titularId],
    );
    expect(Number(total)).toBe(2);
  });

  it('exporta os dados do próprio titular, sem senha e sem dados de outra pessoa', async () => {
    await criarReserva(titularId, 'PENDENTE', [[dia(20), '08:00', '08:50']]);

    const res = await comoTitular(request(app).get('/api/lgpd/meus-dados')).expect(200);
    const json = JSON.stringify(res.body);

    expect(res.body.data.titular).toMatchObject({
      id: titularId,
      email: emailTitular,
      ativo: true,
    });
    expect(res.body.data.consentimentos).toHaveLength(2);
    expect(res.body.data.resumo_tratamento.reservas).toBe(1);
    expect(json).not.toMatch(/senha_hash|\$2[aby]\$/);
    expect(json).not.toContain('Outro Docente LGPD');
  });

  describe('anonimização (DELETE /api/lgpd/meus-dados)', () => {
    let soFutura;
    let mista;
    let soPassada;
    let rejeitada;
    let deOutraPessoa;

    beforeAll(async () => {
      soFutura = await criarReserva(titularId, 'APROVADA', [
        [dia(10), '08:00', '08:50'],
        [dia(11), '08:00', '08:50'],
      ]);
      mista = await criarReserva(titularId, 'APROVADA', [
        [dia(-3), '10:00', '10:50'],
        [dia(12), '10:00', '10:50'],
      ]);
      soPassada = await criarReserva(titularId, 'APROVADA', [[dia(-5), '14:00', '14:50']]);
      rejeitada = await criarReserva(titularId, 'REJEITADA', [[dia(13), '14:00', '14:50']]);
      deOutraPessoa = await criarReserva(outroDocenteId, 'APROVADA', [[dia(10), '10:00', '10:50']]);

      await query(
        `INSERT INTO tokens_redefinicao_senha (usuario_id, token_hash, expira_em)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))`,
        [titularId, `${'a'.repeat(40)}${identificador}`.padEnd(64, '0').slice(0, 64)],
      );

      // Simula registros legados em audit_logs contendo e-mail (antes da tarefa #35).
      await query(
        `INSERT INTO audit_logs (unidade_id, usuario_id, acao, entidade, entidade_id, detalhes)
         VALUES (1, NULL, 'CREATE_USER', 'usuarios', ?, ?)`,
        [titularId, JSON.stringify({ perfil: 'DOCENTE', email: emailTitular })],
      );
      await query(
        `INSERT INTO audit_logs (unidade_id, usuario_id, acao, entidade, entidade_id, detalhes)
         VALUES (1, NULL, 'CREATE_USER', 'usuarios', ?, ?)`,
        [
          outroDocenteId,
          JSON.stringify({
            perfil: 'DOCENTE',
            email: `outro_lgpd_${identificador}@teste-lgpd.serlabs`,
          }),
        ],
      );
    });

    it('recusa senha errada ou falta de confirmação sem mudar nada', async () => {
      await comoTitular(request(app).delete('/api/lgpd/meus-dados'))
        .send({ senha_atual: 'errada', confirmacao: true })
        .expect(400);
      await comoTitular(request(app).delete('/api/lgpd/meus-dados'))
        .send({ senha_atual: SENHA })
        .expect(400);

      const [usuario] = await query(
        'SELECT email, ativo, anonimizado_em FROM usuarios WHERE id = ?',
        [titularId],
      );
      expect(usuario.email).toBe(emailTitular);
      expect(Boolean(Number(usuario.ativo))).toBe(true);
      expect(usuario.anonimizado_em).toBeNull();
      expect(await estado(soFutura)).toEqual({ status: 'APROVADA', ativos: [true, true] });
    });

    it('anonimiza a conta, libera só os horários futuros e corta os emails', async () => {
      await comoTitular(request(app).delete('/api/lgpd/meus-dados'))
        .send({ senha_atual: SENHA, confirmacao: true })
        .expect(200);

      const [usuario] = await query(
        'SELECT nome, email, matricula, curso_vinculado, ativo, anonimizado_em, senha_hash FROM usuarios WHERE id = ?',
        [titularId],
      );
      expect(usuario.nome).toBe(`Usuário Anonimizado #${titularId}`);
      expect(usuario.email).toBe(`anonimizado-${titularId}@anon.serlabs.local`);
      expect(usuario.matricula).toBeNull();
      expect(usuario.curso_vinculado).toBeNull();
      expect(Boolean(Number(usuario.ativo))).toBe(false);
      expect(usuario.anonimizado_em).not.toBeNull();
      await expect(bcrypt.compare(SENHA, usuario.senha_hash)).resolves.toBe(false);

      const [{ tokens }] = await query(
        'SELECT COUNT(*) AS tokens FROM tokens_redefinicao_senha WHERE usuario_id = ?',
        [titularId],
      );
      expect(Number(tokens)).toBe(0);

      // Trilha de auditoria: mantém o registro do titular, mas limpa dados pessoais de detalhes;
      // registros de outras pessoas permanecem intactos.
      const [auditTitular] = await query(
        "SELECT acao, entidade, entidade_id, detalhes, criado_em FROM audit_logs WHERE entidade = 'usuarios' AND entidade_id = ?",
        [titularId],
      );
      expect(auditTitular).toBeDefined();
      expect(auditTitular.acao).toBe('CREATE_USER');
      expect(auditTitular.criado_em).not.toBeNull();
      const detalhesTitular =
        typeof auditTitular.detalhes === 'string'
          ? JSON.parse(auditTitular.detalhes)
          : auditTitular.detalhes;
      expect(detalhesTitular).toEqual({ perfil: 'DOCENTE' });

      const [auditOutro] = await query(
        "SELECT detalhes FROM audit_logs WHERE entidade = 'usuarios' AND entidade_id = ?",
        [outroDocenteId],
      );
      const detalhesOutro =
        typeof auditOutro.detalhes === 'string'
          ? JSON.parse(auditOutro.detalhes)
          : auditOutro.detalhes;
      expect(detalhesOutro).toEqual({
        perfil: 'DOCENTE',
        email: `outro_lgpd_${identificador}@teste-lgpd.serlabs`,
      });

      // Reserva só com horários futuros: cancelada e sem nenhum bloco ocupando o laboratório.
      expect(await estado(soFutura)).toEqual({ status: 'CANCELADA', ativos: [false, false] });
      // Reserva com aula já dada: o histórico fica, só o horário futuro é liberado.
      expect(await estado(mista)).toEqual({ status: 'APROVADA', ativos: [true, false] });
      expect(await estado(soPassada)).toEqual({ status: 'APROVADA', ativos: [true] });
      // Rejeitada e reserva de outra pessoa não são tocadas.
      expect(await estado(rejeitada)).toEqual({ status: 'REJEITADA', ativos: [true] });
      expect(await estado(deOutraPessoa)).toEqual({ status: 'APROVADA', ativos: [true] });

      // O aviso por email não acha mais para onde ir.
      const dados = await findNotificationDataById(soFutura.id);
      expect(dados.docente_email).toBeNull();
      expect(dados.docente_nome).toBe(`Usuário Anonimizado #${titularId}`);
      const dadosOutro = await findNotificationDataById(deOutraPessoa.id);
      expect(dadosOutro.docente_email).toMatch(/@teste-lgpd\.serlabs$/);
    });

    it('depois de anonimizada, o token antigo e o login com a senha antiga não entram mais', async () => {
      await comoTitular(request(app).get('/api/lgpd/meus-dados')).expect(401);

      const login = await request(app)
        .post('/api/users/login')
        .send({ email: emailTitular, senha: SENHA });
      expect(login.status).toBeGreaterThanOrEqual(400);
      expect(login.body.token).toBeUndefined();
    });

    it('o horário liberado pode ser reservado por outra pessoa sem conflito', async () => {
      const conflitos = await query(
        `SELECT COUNT(*) AS total FROM reserva_blocos rb
         JOIN reservas r ON r.id = rb.reserva_id
         WHERE rb.laboratorio_id = ? AND rb.data = ? AND rb.ativo = TRUE
           AND r.status IN ('PENDENTE', 'APROVADA')
           AND rb.hora_inicio < '08:50' AND rb.hora_fim > '08:00'`,
        [laboratorioId, dia(10)],
      );
      expect(Number(conflitos[0].total)).toBe(0);
    });
  });
});
