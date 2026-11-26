import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { mysqlError } from '../helpers/factories.js';

const connection = {};

jest.unstable_mockModule('../../src/config/db.js', () => ({
  default: { getConnection: jest.fn() },
  query: jest.fn(),
  withTransaction: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/notificationOutboxModel.js', () => ({
  insert: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/reservationModel.js', () => ({
  approveById: jest.fn(),
  cancelById: jest.fn(),
  create: jest.fn(),
  findAll: jest.fn(),
  findByCodigo: jest.fn(),
  findById: jest.fn(),
  findNotificationDataById: jest.fn(),
  findPapFile: jest.fn(),
  getLaboratoryRules: jest.fn(),
  rejectById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findActiveById: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/turmaModel.js', () => ({
  findById: jest.fn(),
}));

const db = await import('../../src/config/db.js');
const reservationModel = await import('../../src/models/reservationModel.js');
const turmaModel = await import('../../src/models/turmaModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

const reserva = {
  id: 21,
  docente_id: 3,
  laboratorio_id: 7,
  area_id: 1,
  area: 'SAUDE',
  status: 'PENDENTE',
  curso: 'Enfermagem',
  disciplina: 'Anatomia',
  qtd_alunos: 25,
  observacao: null,
};
const rules = {
  id: 7,
  ativo: 1,
  area_id: 1,
  codigo: 'SAUDE',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};
const docente = { id: 3, perfil: 'DOCENTE' };
const tecnico = { id: 4, perfil: 'TECNICO', area_id: 1 };
const coordenacao = { id: 5, perfil: 'COORDENACAO' };

function blocoFuturo() {
  return {
    data: '2026-11-18',
    hora_inicio: '08:00:00',
    hora_fim: '08:50:00',
  };
}

function silenciarLogDeErro() {
  return jest.spyOn(console, 'error').mockImplementation(() => {});
}

describe('API /api/reservations', () => {
  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date('2026-11-10T10:00:00-03:00'),
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout'],
    });
    db.withTransaction.mockImplementation((callback) => callback(connection));
    reservationModel.getLaboratoryRules.mockResolvedValue(rules);
    userModel.findActiveById.mockImplementation(async (id) => {
      const usuario = {
        3: docente,
        4: tecnico,
        5: coordenacao,
        99: { id: 99, perfil: 'DOCENTE' },
      }[id];
      return usuario ? { ...usuario, ativo: 1 } : null;
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('POST /', () => {
    const criar = (body, claims = docente) =>
      request(app).post('/api/reservations').set('Authorization', bearer(claims)).send(body);
    const dadosValidos = {
      docente_id: 999,
      laboratorio_id: 7,
      curso: 'Enfermagem',
      disciplina: 'Anatomia',
      qtd_alunos: 25,
      pap: { codigo: 'PAP-1' },
      horarios: [blocoFuturo()],
    };

    it('cria uma reserva usando o ID autenticado e ignora status/criado_em do body', async () => {
      reservationModel.create.mockResolvedValue(reserva);
      const body = {
        ...dadosValidos,
        status: 'CANCELADA',
        criado_em: '2000-01-01 00:00:00',
      };

      const response = await criar(body).expect(201);

      expect(response.body.data).toEqual(reserva);
      expect(response.body.data.area).toBe('SAUDE');
      expect(reservationModel.create).toHaveBeenCalledWith(
        connection,
        expect.objectContaining({
          docente_id: docente.id,
          laboratorio_id: 7,
          qtd_alunos: 25,
          pap: { codigo: 'PAP-1', descricao: null },
        }),
      );
      const createArguments = reservationModel.create.mock.calls[0][1];
      expect(createArguments).not.toHaveProperty('status');
      expect(createArguments).not.toHaveProperty('criado_em');
      expect(createArguments.docente_id).not.toBe(body.docente_id);
    });

    it('aceita pap_codigo sem arquivo no multipart', async () => {
      reservationModel.create.mockResolvedValue(reserva);

      const response = await request(app)
        .post('/api/reservations')
        .set('Authorization', bearer(docente))
        .field('laboratorio_id', '7')
        .field('curso', 'Enfermagem')
        .field('disciplina', 'Anatomia')
        .field('qtd_alunos', '25')
        .field('pap_codigo', 'PAP-1')
        .field('horarios', JSON.stringify([blocoFuturo()]))
        .expect(201);

      expect(response.body.data).toEqual(reserva);
      expect(reservationModel.create).toHaveBeenCalledWith(
        connection,
        expect.objectContaining({ pap: { codigo: 'PAP-1', descricao: null } }),
      );
    });

    it('aceita arquivo PAP multipart válido', async () => {
      reservationModel.create.mockResolvedValue(reserva);
      const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

      await request(app)
        .post('/api/reservations')
        .set('Authorization', bearer(docente))
        .field('laboratorio_id', '7')
        .field('curso', 'Enfermagem')
        .field('disciplina', 'Anatomia')
        .field('qtd_alunos', '25')
        .field('horarios', JSON.stringify([blocoFuturo()]))
        .attach('pap_arquivo', png, {
          filename: 'pap.png',
          contentType: 'image/png',
        })
        .expect(201);

      expect(reservationModel.create).toHaveBeenCalledWith(
        connection,
        expect.objectContaining({
          pap: expect.objectContaining({
            nome_arquivo: 'pap.png',
            mime_type: 'image/png',
            conteudo: png,
          }),
        }),
      );
    });

    it('exige autenticação para criar reserva', async () => {
      await request(app).post('/api/reservations').send(dadosValidos).expect(401);
      expect(reservationModel.create).not.toHaveBeenCalled();
    });

    describe('GET /:id/pap', () => {
      it('baixa PAP para o docente responsável', async () => {
        const content = Buffer.from('%PDF-1.7');
        reservationModel.findPapFile.mockResolvedValue({
          conteudo: content,
          mime_type: 'application/pdf',
          nome_arquivo: 'pap.pdf',
          docente_id: docente.id,
          area_id: 1,
        });

        const res = await request(app)
          .get('/api/reservations/21/pap')
          .set('Authorization', bearer(docente))
          .expect(200);

        expect(res.headers['content-type']).toMatch(/application\/pdf/);
        expect(res.headers['content-disposition']).toMatch(/pap\.pdf/);
        expect(res.body).toEqual(content);
      });

      it('bloqueia docente diferente e retorna 404 quando não há PAP', async () => {
        reservationModel.findPapFile.mockResolvedValue({
          conteudo: Buffer.from('%PDF-1.7'),
          mime_type: 'application/pdf',
          nome_arquivo: 'pap.pdf',
          docente_id: 99,
          area_id: 1,
        });
        await request(app)
          .get('/api/reservations/21/pap')
          .set('Authorization', bearer(docente))
          .expect(403);

        reservationModel.findPapFile.mockResolvedValue(null);
        await request(app)
          .get('/api/reservations/21/pap')
          .set('Authorization', bearer(docente))
          .expect(404);
      });
    });

    it.each([
      ['sem laboratório', { ...dadosValidos, laboratorio_id: undefined }],
      ['sem curso em Saúde', { ...dadosValidos, curso: '' }],
      ['sem disciplina em Saúde', { ...dadosValidos, disciplina: '' }],
      ['com quantidade inválida', { ...dadosValidos, qtd_alunos: 0 }],
      ['com quantidade booleana', { ...dadosValidos, qtd_alunos: true }],
      ['sem horários', { ...dadosValidos, horarios: undefined }],
    ])('responde 400 para requisição %s', async (_cenario, body) => {
      await criar(body).expect(400);

      expect(reservationModel.create).not.toHaveBeenCalled();
    });

    it('cria reserva em Saúde sem PAP (201)', async () => {
      reservationModel.create.mockResolvedValue(reserva);

      await criar({ ...dadosValidos, pap: undefined }).expect(201);

      expect(reservationModel.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ pap: null }),
      );
    });

    it('responde 400 quando uma referência não existe', async () => {
      reservationModel.create.mockRejectedValue(mysqlError('ER_NO_REFERENCED_ROW_2'));

      await criar(dadosValidos).expect(400);
    });

    it('cria reserva com turma_id válido derivando curso, disciplina e qtd_alunos', async () => {
      turmaModel.findById.mockResolvedValue({
        id: 12,
        unidade_id: 1,
        docente_id: docente.id,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 25,
        ativo: 1,
      });
      reservationModel.create.mockResolvedValue({ ...reserva, turma_id: 12 });

      const res = await criar({
        laboratorio_id: 7,
        turma_id: 12,
        pap: { codigo: 'PAP-1' },
        horarios: [blocoFuturo()],
      }).expect(201);

      expect(res.body.data.turma_id).toBe(12);
      expect(reservationModel.create).toHaveBeenCalledWith(
        connection,
        expect.objectContaining({
          turma_id: 12,
          curso: 'Enfermagem',
          disciplina: 'Anatomia',
          qtd_alunos: 25,
        }),
      );
    });

    it('cria reserva sem turma_id com turma, curso, disciplina e qtd_alunos digitados e fraciona grupos', async () => {
      reservationModel.create.mockResolvedValue({ ...reserva, turma_id: null, turma: 'ENF-6A' });

      const inicio1 = blocoFuturo();
      const inicio2 = {
        ...inicio1,
        hora_inicio: '11:00',
        hora_fim: '12:40',
      };

      const res = await criar({
        laboratorio_id: 7,
        turma: 'ENF-6A',
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 70,
        horarios: [inicio1, inicio2],
      }).expect(201);

      expect(res.body.data.turma).toBe('ENF-6A');
      expect(reservationModel.create).toHaveBeenCalledWith(
        connection,
        expect.objectContaining({
          turma: 'ENF-6A',
          curso: 'Enfermagem',
          disciplina: 'Anatomia',
          qtd_alunos: 70,
          horarios: expect.arrayContaining([
            expect.objectContaining({ grupo: 1, qtd_alunos: 35 }),
            expect.objectContaining({ grupo: 2, qtd_alunos: 35 }),
          ]),
        }),
      );
      expect(reservationModel.create.mock.calls[0][1].turma_id).toBeUndefined();
    });

    it('retorna 400 quando turma > 60 ou curso/disciplina > 120 caracteres', async () => {
      await criar({ ...dadosValidos, turma: 'T'.repeat(61) }).expect(400);
      await criar({ ...dadosValidos, curso: 'C'.repeat(121) }).expect(400);
      await criar({ ...dadosValidos, disciplina: 'D'.repeat(121) }).expect(400);
      expect(reservationModel.create).not.toHaveBeenCalled();
    });

    it('retorna 400 para turma_id inválido, 404 para inexistente, 409 para inativa e 403 para outro docente', async () => {
      await criar({ ...dadosValidos, turma_id: 'abc' }).expect(400);

      turmaModel.findById.mockResolvedValueOnce(null);
      await criar({ ...dadosValidos, turma_id: 999 }).expect(404);

      turmaModel.findById.mockResolvedValueOnce({
        id: 12,
        unidade_id: 1,
        docente_id: docente.id,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 25,
        ativo: 0,
      });
      await criar({ ...dadosValidos, turma_id: 12 }).expect(409);

      turmaModel.findById.mockResolvedValueOnce({
        id: 12,
        unidade_id: 1,
        docente_id: 99,
        curso: 'Enfermagem',
        disciplina: 'Anatomia',
        qtd_alunos: 25,
        ativo: 1,
      });
      await criar({ ...dadosValidos, turma_id: 12 }).expect(403);
    });

    it('responde 404 quando o laboratório não existe', async () => {
      reservationModel.getLaboratoryRules.mockResolvedValue(null);

      await criar(dadosValidos).expect(404);
      expect(reservationModel.create).not.toHaveBeenCalled();
    });

    it('responde 409 quando o laboratório está inativo', async () => {
      reservationModel.getLaboratoryRules.mockResolvedValue({ ...rules, ativo: 0 });

      await criar(dadosValidos).expect(409);
      expect(reservationModel.create).not.toHaveBeenCalled();
    });

    it('responde 409 quando o MySQL acusa reserva duplicada', async () => {
      reservationModel.create.mockRejectedValue(mysqlError('ER_DUP_ENTRY'));

      const response = await criar(dadosValidos).expect(409);

      expect(response.body).toEqual({
        error: 'Já existe uma reserva deste laboratório ou horário.',
      });
    });

    it('responde 500 genérico pelo handler central quando a persistência falha', async () => {
      silenciarLogDeErro();
      reservationModel.create.mockRejectedValue(new Error('boom'));

      const response = await criar(dadosValidos).expect(500);

      expect(response.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  describe('GET /', () => {
    it('restringe listagem a Técnico e Coordenação', async () => {
      await request(app).get('/api/reservations').set('Authorization', bearer(docente)).expect(403);

      reservationModel.findAll.mockResolvedValue([reserva]);
      const response = await request(app)
        .get('/api/reservations')
        .set('Authorization', bearer(coordenacao))
        .expect(200);
      expect(response.body.data).toEqual([reserva]);
      expect(response.body.data[0].area).toBe('SAUDE');
    });
  });

  describe('GET /:id', () => {
    it('exige autenticação e permite que o docente responsável consulte a reserva', async () => {
      await request(app).get('/api/reservations/21').expect(401);
      reservationModel.findById.mockResolvedValue(reserva);

      const response = await request(app)
        .get('/api/reservations/21')
        .set('Authorization', bearer(docente))
        .expect(200);

      expect(response.body.data).toEqual(reserva);
      expect(response.body.data.area).toBe('SAUDE');
      expect(reservationModel.findById).toHaveBeenCalledWith(21, 1);
    });

    it('permite consulta por Técnico e Coordenação', async () => {
      reservationModel.findById.mockResolvedValue(reserva);

      await request(app)
        .get('/api/reservations/21')
        .set('Authorization', bearer(tecnico))
        .expect(200);
      await request(app)
        .get('/api/reservations/21')
        .set('Authorization', bearer(coordenacao))
        .expect(200);
    });

    it('nega consulta por outro docente', async () => {
      reservationModel.findById.mockResolvedValue(reserva);

      await request(app)
        .get('/api/reservations/21')
        .set('Authorization', bearer({ id: 99, perfil: 'DOCENTE' }))
        .expect(403);
    });

    it.each(['abc', '0', '-1', '1.5', '9007199254740993'])(
      'responde 400 para o id "%s"',
      async (id) => {
        await request(app)
          .get(`/api/reservations/${id}`)
          .set('Authorization', bearer(docente))
          .expect(400);

        expect(reservationModel.findById).not.toHaveBeenCalled();
      },
    );

    it('responde 404 quando a reserva não existe', async () => {
      reservationModel.findById.mockResolvedValue(null);

      await request(app)
        .get('/api/reservations/999')
        .set('Authorization', bearer(docente))
        .expect(404);
    });
  });

  describe('PATCH /:id/cancel', () => {
    it('permite ao dono cancelar e solicita cancelamento persistente', async () => {
      reservationModel.cancelById.mockResolvedValue(true);

      const response = await request(app)
        .patch('/api/reservations/21/cancel')
        .set('Authorization', bearer(docente))
        .expect(200);

      expect(response.body).toEqual({ message: 'Reserva cancelada com sucesso' });
      expect(reservationModel.cancelById).toHaveBeenCalledWith(expect.any(Object), 21, {
        usuarioId: docente.id,
        perfil: docente.perfil,
        unidadeId: 1,
      });
    });

    it('permite cancelamento por Técnico e Coordenação', async () => {
      reservationModel.cancelById.mockResolvedValue(true);

      await request(app)
        .patch('/api/reservations/21/cancel')
        .set('Authorization', bearer(tecnico))
        .expect(200);
      await request(app)
        .patch('/api/reservations/21/cancel')
        .set('Authorization', bearer(coordenacao))
        .expect(200);
    });

    it('responde 403 se o usuário não for dono', async () => {
      reservationModel.cancelById.mockRejectedValue(
        Object.assign(new Error('Você não pode cancelar esta reserva'), {
          code: 'RESERVATION_FORBIDDEN',
        }),
      );

      await request(app)
        .patch('/api/reservations/21/cancel')
        .set('Authorization', bearer({ id: 99, perfil: 'DOCENTE' }))
        .expect(403);
    });

    it('responde 404 quando a reserva não existe', async () => {
      reservationModel.cancelById.mockResolvedValue(false);

      await request(app)
        .patch('/api/reservations/999/cancel')
        .set('Authorization', bearer(docente))
        .expect(404);
    });

    it('responde 400 para id inválido', async () => {
      await request(app)
        .patch('/api/reservations/abc/cancel')
        .set('Authorization', bearer(docente))
        .expect(400);

      expect(reservationModel.cancelById).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /:id/approve', () => {
    it('permite Técnico/Coordenação e envia o avaliador e a justificativa', async () => {
      reservationModel.approveById.mockResolvedValue(true);

      const response = await request(app)
        .patch('/api/reservations/21/approve')
        .set('Authorization', bearer(tecnico))
        .send({ justificativa: 'Documentação conferida' })
        .expect(200);

      expect(response.body).toEqual({ message: 'Reserva aprovada com sucesso' });
      expect(reservationModel.approveById).toHaveBeenCalledWith(
        expect.any(Object),
        21,
        tecnico.id,
        'Documentação conferida',
        tecnico.area_id,
        1,
      );
    });

    it('nega a aprovação para Docente e exige autenticação', async () => {
      await request(app).patch('/api/reservations/21/approve').expect(401);
      await request(app)
        .patch('/api/reservations/21/approve')
        .set('Authorization', bearer(docente))
        .expect(403);
      expect(reservationModel.approveById).not.toHaveBeenCalled();
    });

    it('responde 409 quando aprovação conflita com reserva confirmada', async () => {
      reservationModel.approveById.mockRejectedValue(
        Object.assign(new Error('Horário conflita com reserva aprovada'), {
          code: 'RESERVATION_TIME_CONFLICT',
        }),
      );

      await request(app)
        .patch('/api/reservations/21/approve')
        .set('Authorization', bearer(coordenacao))
        .expect(409);
    });

    it('responde 409 se a reserva não está pendente', async () => {
      reservationModel.approveById.mockRejectedValue(
        Object.assign(new Error('A reserva já foi decidida'), {
          code: 'RESERVATION_NOT_PENDING',
        }),
      );

      await request(app)
        .patch('/api/reservations/21/approve')
        .set('Authorization', bearer(coordenacao))
        .expect(409);
    });

    it('valida justificativa e ID, e responde 404 para reserva inexistente', async () => {
      await request(app)
        .patch('/api/reservations/abc/approve')
        .set('Authorization', bearer(tecnico))
        .expect(400);
      await request(app)
        .patch('/api/reservations/21/approve')
        .set('Authorization', bearer(tecnico))
        .send({ justificativa: 42 })
        .expect(400);

      reservationModel.approveById.mockResolvedValue(false);
      await request(app)
        .patch('/api/reservations/21/approve')
        .set('Authorization', bearer(tecnico))
        .expect(404);
    });
  });

  describe('PATCH /:id/reject', () => {
    it('rejeita solicitação pendente e registra justificativa', async () => {
      reservationModel.rejectById.mockResolvedValue(true);

      const response = await request(app)
        .patch('/api/reservations/21/reject')
        .set('Authorization', bearer(coordenacao))
        .send({ justificativa: 'Falta autorização' })
        .expect(200);

      expect(response.body).toEqual({ message: 'Reserva rejeitada com sucesso' });
      expect(reservationModel.rejectById).toHaveBeenCalledWith(
        expect.any(Object),
        21,
        coordenacao.id,
        'Falta autorização',
        null,
        1,
      );
    });

    it('nega a rejeição para Docente e trata reserva inexistente', async () => {
      await request(app)
        .patch('/api/reservations/21/reject')
        .set('Authorization', bearer(docente))
        .expect(403);

      reservationModel.rejectById.mockResolvedValue(false);
      await request(app)
        .patch('/api/reservations/21/reject')
        .set('Authorization', bearer(tecnico))
        .send({ justificativa: 'Reserva inexistente' })
        .expect(404);
    });

    it('responde 409 se a reserva já foi decidida', async () => {
      reservationModel.rejectById.mockRejectedValue(
        Object.assign(new Error('A reserva já foi decidida'), {
          code: 'RESERVATION_NOT_PENDING',
        }),
      );

      await request(app)
        .patch('/api/reservations/21/reject')
        .set('Authorization', bearer(tecnico))
        .send({ justificativa: 'Já decidida' })
        .expect(409);
    });

    it.each([
      ['ausente', {}],
      ['null', { justificativa: null }],
      ['string vazia', { justificativa: '' }],
      ['só espaços', { justificativa: '   ' }],
    ])(
      'responde 400 quando justificativa é %s e não chama o model',
      async (_cenario, requestBody) => {
        const response = await request(app)
          .patch('/api/reservations/21/reject')
          .set('Authorization', bearer(tecnico))
          .send(requestBody)
          .expect(400);

        expect(response.body).toEqual({
          error: 'justificativa é obrigatória para rejeitar uma reserva',
        });
        expect(reservationModel.rejectById).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['número', { justificativa: 123 }],
      ['mais de 2000 caracteres', { justificativa: 'a'.repeat(2001) }],
    ])(
      'responde 400 quando justificativa é %s e não chama o model',
      async (_cenario, requestBody) => {
        const response = await request(app)
          .patch('/api/reservations/21/reject')
          .set('Authorization', bearer(tecnico))
          .send(requestBody)
          .expect(400);

        expect(response.body).toEqual({
          error: 'justificativa deve ser um texto de até 2000 caracteres',
        });
        expect(reservationModel.rejectById).not.toHaveBeenCalled();
      },
    );
  });

  // Erros inesperados de qualquer rota caem no handler central: 500 genérico, sem detalhes.
  describe('erros inesperados', () => {
    it.each([
      ['GET /', 'findAll', (req) => req.get('/api/reservations')],
      ['GET /:id', 'findById', (req) => req.get('/api/reservations/21')],
      ['PATCH /:id/approve', 'approveById', (req) => req.patch('/api/reservations/21/approve')],
      [
        'PATCH /:id/reject',
        'rejectById',
        (req) => req.patch('/api/reservations/21/reject').send({ justificativa: 'Falha no banco' }),
      ],
      ['PATCH /:id/cancel', 'cancelById', (req) => req.patch('/api/reservations/21/cancel')],
    ])('%s responde 500 genérico', async (_rota, modelFn, montar) => {
      silenciarLogDeErro();
      reservationModel[modelFn].mockRejectedValue(new Error('ECONNREFUSED'));

      const response = await montar(request(app)).set('Authorization', bearer(coordenacao));

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Erro interno no servidor.' });
    });
  });

  // Fora da criação, erro de constraint do MySQL é inesperado: a mensagem da criação
  // ("docente_id ou laboratorio_id...") não faria sentido aqui.
  it('aprovar com avaliador que não existe mais no banco responde 500, e não 400', async () => {
    silenciarLogDeErro();
    reservationModel.approveById.mockRejectedValue(mysqlError('ER_NO_REFERENCED_ROW_2'));

    const response = await request(app)
      .patch('/api/reservations/21/approve')
      .set('Authorization', bearer(coordenacao))
      .expect(500);

    expect(response.body).toEqual({ error: 'Erro interno no servidor.' });
  });

  it('erro com code herdado de Object não é tratado como erro de negócio', async () => {
    silenciarLogDeErro();
    const error = new Error('estranho');
    error.code = 'constructor';
    reservationModel.findAll.mockResolvedValue([]);
    reservationModel.cancelById.mockRejectedValue(error);

    await request(app)
      .patch('/api/reservations/21/cancel')
      .set('Authorization', bearer(coordenacao))
      .expect(500);
  });

  describe('PATCH /:id/reject (casos de borda)', () => {
    it('responde 409 quando o laboratório da reserva está inativo', async () => {
      const error = new Error('O laboratório está inativo');
      error.code = 'LABORATORY_INACTIVE';
      reservationModel.rejectById.mockRejectedValue(error);

      const response = await request(app)
        .patch('/api/reservations/21/reject')
        .set('Authorization', bearer(coordenacao))
        .send({ justificativa: 'Laboratório inativo' })
        .expect(409);

      expect(response.body).toEqual({ error: 'O laboratório está inativo' });
    });

    it('responde 400 com ID inválido, sem chegar no model', async () => {
      await request(app)
        .patch('/api/reservations/abc/reject')
        .set('Authorization', bearer(coordenacao))
        .expect(400);

      expect(reservationModel.rejectById).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/reservations/codigo/:codigo', () => {
    const reservaComCodigo = { ...reserva, codigo: 'SAU-2026-00021' };

    it('permite ao docente dono consultar a própria reserva com normalização case-insensitive', async () => {
      reservationModel.findByCodigo.mockResolvedValueOnce(reservaComCodigo);

      const response = await request(app)
        .get('/api/reservations/codigo/sau-2026-00021')
        .set('Authorization', bearer(docente))
        .expect(200);

      expect(reservationModel.findByCodigo).toHaveBeenCalledWith('SAU-2026-00021', 1);
      expect(response.body.data).toEqual(reservaComCodigo);
    });

    it('bloqueia acesso cross-tenant retornando 404 quando a reserva pertence a outra unidade', async () => {
      reservationModel.findByCodigo.mockResolvedValueOnce({ ...reservaComCodigo, unidade_id: 2 });

      await request(app)
        .get('/api/reservations/codigo/SAU-2026-00021')
        .set('Authorization', bearer(coordenacao))
        .expect(404);
    });

    it('bloqueia com 403 quando docente tenta consultar reserva de outro docente', async () => {
      reservationModel.findByCodigo.mockResolvedValueOnce(reservaComCodigo);

      await request(app)
        .get('/api/reservations/codigo/SAU-2026-00021')
        .set('Authorization', bearer({ id: 99, perfil: 'DOCENTE' }))
        .expect(403);
    });

    it('permite Técnico da mesma área e bloqueia Técnico de outra área com 403', async () => {
      reservationModel.findByCodigo.mockResolvedValueOnce(reservaComCodigo);

      await request(app)
        .get('/api/reservations/codigo/SAU-2026-00021')
        .set('Authorization', bearer(tecnico))
        .expect(200);

      reservationModel.findByCodigo.mockResolvedValueOnce({ ...reservaComCodigo, area_id: 2 });

      await request(app)
        .get('/api/reservations/codigo/TI-2026-00021')
        .set('Authorization', bearer(tecnico))
        .expect(403);
    });

    it('permite Coordenação consultar qualquer reserva', async () => {
      reservationModel.findByCodigo.mockResolvedValueOnce(reservaComCodigo);

      const response = await request(app)
        .get('/api/reservations/codigo/SAU-2026-00021')
        .set('Authorization', bearer(coordenacao))
        .expect(200);

      expect(response.body.data.codigo).toBe('SAU-2026-00021');
    });

    it('retorna 404 quando a reserva não existe', async () => {
      reservationModel.findByCodigo.mockResolvedValueOnce(null);

      await request(app)
        .get('/api/reservations/codigo/SAU-2026-99999')
        .set('Authorization', bearer(coordenacao))
        .expect(404);
    });

    it('retorna 400 quando o código excede o tamanho máximo', async () => {
      await request(app)
        .get(`/api/reservations/codigo/${'A'.repeat(33)}`)
        .set('Authorization', bearer(coordenacao))
        .expect(400);

      expect(reservationModel.findByCodigo).not.toHaveBeenCalled();
    });

    it('retorna 403 quando Técnico não tem área atribuída', async () => {
      userModel.findActiveById.mockResolvedValueOnce({
        id: 4,
        perfil: 'TECNICO',
        area_id: null,
        ativo: 1,
      });

      await request(app)
        .get('/api/reservations/codigo/SAU-2026-00021')
        .set('Authorization', bearer(tecnico))
        .expect(403);

      expect(reservationModel.findByCodigo).not.toHaveBeenCalled();
    });
  });
});
