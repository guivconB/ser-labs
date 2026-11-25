import request from 'supertest';
import app from '../../src/app.js';
import pool, { query } from '../../src/config/db.js';
import { tokenFor } from '../helpers/auth.js';
import { assertIsTestDatabase } from '../setup/testDb.js';

// Relatórios contra o MySQL real, com números conferidos à mão.
// Os dados ficam num mês distante (MES) e num laboratório de TI criado aqui, para os totais
// não dependerem do que outros testes ou o seed deixaram no banco.

const MES = '2031-07';
const identificador = `${Date.now()}_${process.pid}`;
const nomeDocente = `Docente Relatorio ${identificador}`;

let coordenadorId;
let docenteId;
let laboratorioId;
const reservaIds = [];

let comoCoordenacao;

async function criarReserva(status, blocos, { curso = 'Sistemas', criadoEm, decisao } = {}) {
  const reserva = await query(
    `INSERT INTO reservas (docente_id, laboratorio_id, status, curso, disciplina, qtd_alunos, criado_em)
     VALUES (?, ?, ?, ?, 'Redes', 20, ?)`,
    [docenteId, laboratorioId, status, curso, criadoEm ?? `${MES}-01 08:00:00`],
  );
  reservaIds.push(reserva.insertId);

  for (const [data, inicio, fim, ativo = true] of blocos) {
    await query(
      `INSERT INTO reserva_blocos (reserva_id, laboratorio_id, data, hora_inicio, hora_fim, grupo, ativo)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [reserva.insertId, laboratorioId, data, inicio, fim, ativo],
    );
  }

  if (decisao) {
    await query(
      `INSERT INTO aprovacoes (reserva_id, avaliador_id, decisao, justificativa, decidido_em)
       VALUES (?, ?, ?, ?, ?)`,
      [reserva.insertId, coordenadorId, decisao.tipo, decisao.justificativa ?? null, decisao.em],
    );
  }
  return reserva.insertId;
}

beforeAll(async () => {
  assertIsTestDatabase(process.env.DB_NAME);

  const [coordenador] = await query(
    "SELECT id FROM usuarios WHERE email = 'coordenacao@serlabs.edu.br'",
  );
  const [area] = await query("SELECT id FROM areas WHERE codigo = 'TI'");
  if (!coordenador || !area) throw new Error('Seed de Coordenação ou área de TI ausente');
  coordenadorId = coordenador.id;
  comoCoordenacao = (req) =>
    req.set('Authorization', `Bearer ${tokenFor({ id: coordenadorId, perfil: 'COORDENACAO' })}`);

  const [existente] = await query(
    "SELECT COUNT(*) AS total FROM reserva_blocos WHERE DATE_FORMAT(data, '%Y-%m') = ?",
    [MES],
  );
  if (Number(existente.total) > 0)
    throw new Error(`O mês ${MES} já tem reservas no banco de testes`);

  docenteId = (
    await query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, 'hash-de-teste', 'DOCENTE')`,
      [nomeDocente, `docente_relatorio_${identificador}@teste-relatorios.serlabs`],
    )
  ).insertId;
  laboratorioId = (
    await query('INSERT INTO laboratorios (area_id, nome, capacidade) VALUES (?, ?, 30)', [
      area.id,
      `Lab Relatorio ${identificador}`,
    ])
  ).insertId;

  // APROVADA: 1 h + 2 h = 3 h no mês, decidida 2 h depois de criada.
  await criarReserva(
    'APROVADA',
    [
      [`${MES}-10`, '08:00', '09:00'],
      [`${MES}-11`, '10:00', '12:00'],
    ],
    { criadoEm: `${MES}-01 08:00:00`, decisao: { tipo: 'APROVADA', em: `${MES}-01 10:00:00` } },
  );
  // PENDENTE e CANCELADA não contam horas.
  await criarReserva('PENDENTE', [[`${MES}-12`, '08:00', '09:00']]);
  await criarReserva('CANCELADA', [[`${MES}-13`, '08:00', '09:00', false]]);
  // REJEITADA, decidida 4 h depois, com textos que viram fórmula no Excel se não forem tratados.
  await criarReserva('REJEITADA', [[`${MES}-14`, '08:00', '09:00']], {
    curso: '+Sistemas',
    criadoEm: `${MES}-02 08:00:00`,
    decisao: {
      tipo: 'REJEITADA',
      justificativa: '=HYPERLINK("http://exemplo.invalid";"clique")',
      em: `${MES}-02 12:00:00`,
    },
  });
  // APROVADA no mês seguinte: não pode entrar em nenhum número de MES.
  await criarReserva('APROVADA', [['2031-08-05', '08:00', '12:00']]);
});

afterAll(async () => {
  if (reservaIds.length > 0) {
    const marcadores = reservaIds.map(() => '?').join(', ');
    await query(`DELETE FROM aprovacoes WHERE reserva_id IN (${marcadores})`, reservaIds);
    await query(`DELETE FROM reservas WHERE id IN (${marcadores})`, reservaIds);
  }
  if (laboratorioId) await query('DELETE FROM laboratorios WHERE id = ?', [laboratorioId]);
  if (docenteId) await query('DELETE FROM usuarios WHERE id = ?', [docenteId]);
  await pool.end();
});

describe('Integração: relatórios no MySQL', () => {
  it('ocupação de TI soma só as horas APROVADAS do mês', async () => {
    const res = await comoCoordenacao(
      request(app).get(`/api/relatorios/ocupacao?area_codigo=TI&mes_ano=${MES}`),
    ).expect(200);

    expect(res.body.horasReservadas).toBe(3);
    expect(res.body.docentesTop).toEqual([{ nome: nomeDocente, horas: 3 }]);
    expect(res.body.horariosPico).toEqual(
      expect.arrayContaining([
        { horario: '08:00 - 09:00', solicitacoes: 1 },
        { horario: '10:00 - 12:00', solicitacoes: 1 },
      ]),
    );
    expect(res.body.horariosPico).toHaveLength(2);
    expect(res.body.ocupacaoGeral.tecnologia).toBeGreaterThanOrEqual(0);
    expect(res.body.ocupacaoGeral.tecnologia).toBeLessThanOrEqual(100);
  });

  it('o filtro de área deixa de fora o que é de outra área', async () => {
    const res = await comoCoordenacao(
      request(app).get(`/api/relatorios/ocupacao?area_codigo=SAUDE&mes_ano=${MES}`),
    ).expect(200);

    expect(res.body.horasReservadas).toBe(0);
    expect(res.body.docentesTop).toEqual([]);
  });

  it('métricas contam cada status uma vez e calculam o tempo médio de decisão', async () => {
    const res = await comoCoordenacao(
      request(app).get(`/api/relatorios/metricas?area_codigo=TI&mes_ano=${MES}`),
    ).expect(200);

    expect(res.body).toEqual({
      porStatus: { APROVADA: 1, PENDENTE: 1, REJEITADA: 1, CANCELADA: 1 },
      taxaAprovacao: 25,
      taxaRejeicao: 25,
      tempoMedioAprovacaoHoras: 3, // (2 h + 4 h) / 2
    });
  });

  it('exporta o CSV do mês com todos os blocos e sem fórmulas executáveis', async () => {
    const res = await comoCoordenacao(
      request(app).get(`/api/relatorios/exportar?area_codigo=TI&mes_ano=${MES}`),
    ).expect(200);

    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="relatorio-reservas-${MES}.csv"`,
    );

    const linhas = res.text.replace(/^\uFEFF/, '').split('\n');
    expect(linhas[0]).toMatch(/^Codigo;Data;HoraInicio/);
    // 2 blocos da aprovada + pendente + cancelada + rejeitada; o mês seguinte fica de fora.
    expect(linhas).toHaveLength(1 + 5);
    expect(res.text).not.toContain('2031-08-05');

    const rejeitada = linhas.find((linha) => linha.includes('REJEITADA'));
    const campos = rejeitada.split(';');
    expect(campos[7]).toBe("'+Sistemas");
    expect(rejeitada).toContain(`"'=HYPERLINK(""http://exemplo.invalid""`);
    // Nenhum campo começa com caractere de fórmula.
    for (const linha of linhas.slice(1)) {
      for (const campo of linha.split(';')) {
        expect(campo.replace(/^"/, '')).not.toMatch(/^[=+@]/);
      }
    }
  });

  it('a janela de 3 meses soma o mês seguinte e a CSV traz os dois meses', async () => {
    const ocupacao = await comoCoordenacao(
      request(app).get('/api/relatorios/ocupacao?area_codigo=TI&mes_ano=2031-08&periodo_meses=3'),
    ).expect(200);

    // 3 h em julho + 4 h em agosto
    expect(ocupacao.body.periodo).toEqual({ inicio: '2031-06', fim: '2031-08', meses: 3 });
    const docente = ocupacao.body.docentesTop.find((item) => item.nome === nomeDocente);
    expect(docente?.horas).toBe(7);

    const soAgosto = await comoCoordenacao(
      request(app).get('/api/relatorios/ocupacao?area_codigo=TI&mes_ano=2031-08'),
    ).expect(200);
    expect(soAgosto.body.docentesTop.find((item) => item.nome === nomeDocente)?.horas).toBe(4);

    const csv = await comoCoordenacao(
      request(app).get('/api/relatorios/exportar?area_codigo=TI&mes_ano=2031-08&periodo_meses=3'),
    ).expect(200);
    expect(csv.headers['content-disposition']).toBe(
      'attachment; filename="relatorio-reservas-2031-06-a-2031-08.csv"',
    );
    expect(csv.text).toContain(`${MES}-10`);
    expect(csv.text).toContain('2031-08-05');
  });

  it('métricas com periodo_meses=3 agregam os meses da janela', async () => {
    const res = await comoCoordenacao(
      request(app).get('/api/relatorios/metricas?area_codigo=TI&mes_ano=2031-08&periodo_meses=3'),
    ).expect(200);

    expect(res.body).toEqual({
      porStatus: { APROVADA: 2, PENDENTE: 1, REJEITADA: 1, CANCELADA: 1 },
      taxaAprovacao: 40,
      taxaRejeicao: 20,
      tempoMedioAprovacaoHoras: 3,
    });
  });

  it('recusa filtros inválidos com 400', async () => {
    await comoCoordenacao(request(app).get('/api/relatorios/metricas?mes_ano=2031-13')).expect(400);
    await comoCoordenacao(request(app).get('/api/relatorios/metricas?area_codigo=XYZ')).expect(400);
    await comoCoordenacao(request(app).get('/api/relatorios/metricas?periodo_meses=4')).expect(400);
  });
});
