import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';

jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  create: jest.fn(),
  linkUserToUnit: jest.fn(),
  findAll: jest.fn(),
  findActiveById: jest.fn(),
  findByEmail: jest.fn(),
  findById: jest.fn(),
  findUserUnitLink: jest.fn(),
  findUserUnits: jest.fn(),
  updateById: jest.fn(),
  updateOwnProfile: jest.fn(),
  deactivateById: jest.fn(),
  reactivateById: jest.fn(),
  updatePasswordById: jest.fn(),
  findInstitutionDomainByUnidadeId: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/turmaModel.js', () => ({
  findMine: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
}));

const userModel = await import('../../src/models/userModel.js');
const turmaModel = await import('../../src/models/turmaModel.js');
const { default: app } = await import('../../src/app.js');
const { default: swaggerSpec } = await import('../../src/docs/swaggerConfig.js');

describe('POST /api/turmas/import', () => {
  function mockCoordAuth() {
    userModel.findActiveById.mockResolvedValue({
      id: 1,
      perfil: 'COORDENACAO',
      unidade_id: 1,
      ativo: 1,
      must_change_password: 0,
    });
    userModel.findUserUnitLink.mockImplementation(async (uid) => ({
      unidade_id: 1,
      perfil: uid === 1 ? 'COORDENACAO' : 'DOCENTE',
      ativo: 1,
    }));
  }

  it('importa turmas via upload CSV quando enviado pela Coordenação', async () => {
    mockCoordAuth();
    userModel.findByEmail.mockResolvedValue({ id: 10, perfil: 'DOCENTE', unidade_id: 1 });
    userModel.findById.mockResolvedValue({ id: 10, perfil: 'DOCENTE', unidade_id: 1 });
    turmaModel.create.mockResolvedValue({ id: 50, curso: 'Enfermagem', turma: 'ENF-1' });

    const csv = 'docente_email,curso,turma,qtd_alunos\ndocente@serlabs.edu.br,Enfermagem,ENF-1,30';
    const res = await request(app)
      .post('/api/turmas/import')
      .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO' }))
      .attach('arquivo', Buffer.from(csv, 'utf8'), {
        filename: 'turmas.csv',
        contentType: 'text/csv',
      });

    expect(res.status).toBe(200);
    expect(res.body.criados).toBe(1);
    expect(res.body.erros).toEqual([]);
  });

  it('retorna 400 quando arquivo não é enviado ou tem extensão inválida', async () => {
    mockCoordAuth();

    const semArquivo = await request(app)
      .post('/api/turmas/import')
      .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO' }));
    expect(semArquivo.status).toBe(400);

    const extInvalida = await request(app)
      .post('/api/turmas/import')
      .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO' }))
      .attach('arquivo', Buffer.from('abc', 'utf8'), {
        filename: 'turmas.pdf',
        contentType: 'application/pdf',
      });
    expect(extInvalida.status).toBe(400);

    const csvVazio = await request(app)
      .post('/api/turmas/import')
      .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO' }))
      .attach('arquivo', Buffer.from('   ', 'utf8'), {
        filename: 'vazio.csv',
        contentType: 'text/csv',
      });
    expect(csvVazio.status).toBe(400);
  });

  it('retorna 400 quando o campo do upload é inesperado e 413 se exceder 2 MB', async () => {
    mockCoordAuth();

    const campoErrado = await request(app)
      .post('/api/turmas/import')
      .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO' }))
      .attach('outro_campo', Buffer.from('a,b\n1,2', 'utf8'), {
        filename: 'turmas.csv',
        contentType: 'text/csv',
      });
    expect(campoErrado.status).toBe(400);

    const grande = Buffer.alloc(2 * 1024 * 1024 + 10, 'a');
    const muitoGrande = await request(app)
      .post('/api/turmas/import')
      .set('Authorization', bearer({ id: 1, perfil: 'COORDENACAO' }))
      .attach('arquivo', grande, {
        filename: 'grande.csv',
        contentType: 'text/csv',
      });
    expect(muitoGrande.status).toBe(413);
  });

  it('documenta requestBody multipart/form-data, resposta e códigos de erro no Swagger', () => {
    const op = swaggerSpec.paths['/turmas/import']?.post;
    expect(op).toBeDefined();
    expect(op.requestBody?.required).toBe(true);
    expect(
      op.requestBody?.content?.['multipart/form-data']?.schema?.properties?.arquivo,
    ).toMatchObject({ type: 'string', format: 'binary' });
    expect(op.responses['200']?.content?.['application/json']?.schema?.properties).toEqual(
      expect.objectContaining({
        criados: expect.any(Object),
        erros: expect.any(Object),
      }),
    );
    expect(op.responses).toHaveProperty('400');
    expect(op.responses).toHaveProperty('401');
    expect(op.responses).toHaveProperty('403');
    expect(op.responses).toHaveProperty('413');
    expect(op.responses).toHaveProperty('500');
  });
});
