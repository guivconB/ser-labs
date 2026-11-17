import { jest } from '@jest/globals';
import request from 'supertest';
import { bearer } from '../helpers/auth.js';
import { buildLaboratorio } from '../helpers/factories.js';

// Requisições HTTP reais contra o app Express; só a persistência é substituída.
jest.unstable_mockModule('../../src/models/laboratorioModel.js', () => ({
  create: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findEquipamentos: jest.fn(),
  updateById: jest.fn(),
  deactivateById: jest.fn(),
  reactivateById: jest.fn(),
  availability: jest.fn(),
  availabilityRules: jest.fn(),
  findLiveStatus: jest.fn(),
  countAgendamentosPeriodo: jest.fn(),
  findProfessoresFrequentes: jest.fn(),
  findHorariosMaisSolicitados: jest.fn(),
  findAgendamentosSemana: jest.fn(),
  saveFoto: jest.fn(),
  findFoto: jest.fn(),
  removeFoto: jest.fn(),
}));

jest.unstable_mockModule('../../src/models/userModel.js', () => ({ findActiveById: jest.fn() }));

const laboratorioModel = await import('../../src/models/laboratorioModel.js');
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');

const COORDENACAO = { id: 1, perfil: 'COORDENACAO' };
const TECNICO = { id: 2, perfil: 'TECNICO' };
const DOCENTE = { id: 3, perfil: 'DOCENTE' };

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF', 'latin1'),
  Buffer.from([0x10, 0, 0, 0]),
  Buffer.from('WEBPVP8 ', 'latin1'),
]);
const CINCO_MB = 5 * 1024 * 1024;

beforeEach(() => {
  userModel.findActiveById.mockImplementation(async (id) => ({
    id,
    perfil: { 1: 'COORDENACAO', 2: 'TECNICO', 3: 'DOCENTE' }[id],
    ativo: 1,
  }));
});

describe('API POST /api/laboratorios/:id/foto', () => {
  it('Técnico envia a foto e recebe o laboratório atualizado', async () => {
    const atualizado = buildLaboratorio({ foto_url: '/api/laboratorios/5/foto?v=1' });
    laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
    laboratorioModel.saveFoto.mockResolvedValue(atualizado);

    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', JPEG, { filename: 'lab.jpg', contentType: 'image/jpeg' })
      .expect(200);

    expect(res.body.data).toEqual(atualizado);
    expect(laboratorioModel.saveFoto).toHaveBeenCalledTimes(1);
    const [id, dados] = laboratorioModel.saveFoto.mock.calls[0];
    expect(id).toBe(5);
    expect(dados.foto_mime).toBe('image/jpeg');
    expect(dados.foto_blob.equals(JPEG)).toBe(true);
    expect(dados.foto_url).toMatch(/^\/api\/laboratorios\/5\/foto\?v=\d+$/);
  });

  it('a Coordenação também pode enviar', async () => {
    laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
    laboratorioModel.saveFoto.mockResolvedValue(buildLaboratorio());

    await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(COORDENACAO))
      .attach('foto', PNG, { filename: 'lab.png', contentType: 'image/png' })
      .expect(200);
  });

  it('exige autenticação', async () => {
    await request(app)
      .post('/api/laboratorios/5/foto')
      .attach('foto', JPEG, { filename: 'lab.jpg', contentType: 'image/jpeg' })
      .expect(401);

    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('nega ao Docente', async () => {
    await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(DOCENTE))
      .attach('foto', JPEG, { filename: 'lab.jpg', contentType: 'image/jpeg' })
      .expect(403);

    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('responde 400 com ID inválido', async () => {
    await request(app)
      .post('/api/laboratorios/abc/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', JPEG, { filename: 'lab.jpg', contentType: 'image/jpeg' })
      .expect(400);

    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('responde 400 quando nenhum arquivo é enviado', async () => {
    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .field('nome', 'sem arquivo')
      .expect(400);

    expect(res.body.error).toMatch(/Selecione uma imagem/);
    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('recusa tipo de arquivo que não é imagem, com a mensagem da foto (não a da PAP)', async () => {
    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', Buffer.from('texto'), { filename: 'nota.txt', contentType: 'text/plain' })
      .expect(400);

    expect(res.body.error).toBe('A foto deve ser JPG, PNG ou WEBP');
    expect(res.body.error).not.toMatch(/PAP|PDF/);
    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('recusa PDF, que só vale para a PAP', async () => {
    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', Buffer.from('%PDF'), { filename: 'a.pdf', contentType: 'application/pdf' })
      .expect(400);

    expect(res.body.error).toBe('A foto deve ser JPG, PNG ou WEBP');
  });

  it('aceita WEBP', async () => {
    laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
    laboratorioModel.saveFoto.mockResolvedValue(buildLaboratorio());

    await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', WEBP, { filename: 'lab.webp', contentType: 'image/webp' })
      .expect(200);
  });

  it.each([
    ['texto com tipo de JPG', Buffer.from('<html>oi</html>'), 'image/jpeg'],
    ['JPG declarado como PNG', JPEG, 'image/png'],
    ['PNG declarado como WEBP', PNG, 'image/webp'],
  ])('recusa arquivo cujo conteúdo não bate com o tipo (%s)', async (_caso, arquivo, tipo) => {
    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', arquivo, { filename: 'foto', contentType: tipo })
      .expect(400);

    expect(res.body.error).toBe('A foto deve ser JPG, PNG ou WEBP');
    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('recusa foto acima de 5 MB com a mensagem da foto', async () => {
    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', Buffer.alloc(CINCO_MB + 1), {
        filename: 'grande.jpg',
        contentType: 'image/jpeg',
      })
      .expect(413);

    expect(res.body.error).toBe('A foto deve ter no máximo 5 MB');
    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });

  it('aceita uma foto de exatamente 5 MB', async () => {
    laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
    laboratorioModel.saveFoto.mockResolvedValue(buildLaboratorio());

    await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', Buffer.concat([JPEG, Buffer.alloc(CINCO_MB - JPEG.length)]), {
        filename: 'limite.jpg',
        contentType: 'image/jpeg',
      })
      .expect(200);
  });

  it('avisa quando o arquivo vem em outro campo que não "foto"', async () => {
    const res = await request(app)
      .post('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('arquivo', JPEG, { filename: 'lab.jpg', contentType: 'image/jpeg' })
      .expect(400);

    expect(res.body.error).toBe('Envie a foto no campo "foto"');
  });

  it('responde 404 quando o laboratório não existe', async () => {
    laboratorioModel.findById.mockResolvedValue(null);

    await request(app)
      .post('/api/laboratorios/999/foto')
      .set('Authorization', bearer(TECNICO))
      .attach('foto', JPEG, { filename: 'lab.jpg', contentType: 'image/jpeg' })
      .expect(404);

    expect(laboratorioModel.saveFoto).not.toHaveBeenCalled();
  });
});

describe('API GET /api/laboratorios/:id/foto', () => {
  it('é pública: devolve a imagem com o tipo e o cache certos, sem token', async () => {
    laboratorioModel.findFoto.mockResolvedValue({ foto_blob: JPEG, foto_mime: 'image/png' });

    const res = await request(app).get('/api/laboratorios/5/foto').expect(200);

    expect(res.headers['content-type']).toMatch(/image\/png/);
    expect(res.headers['cache-control']).toBe('public, max-age=3600');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(res.body).equals(JPEG)).toBe(true);
  });

  it('usa image/jpeg quando o tipo não foi gravado', async () => {
    laboratorioModel.findFoto.mockResolvedValue({ foto_blob: JPEG, foto_mime: null });

    const res = await request(app).get('/api/laboratorios/5/foto').expect(200);

    expect(res.headers['content-type']).toMatch(/image\/jpeg/);
  });

  it('responde 404 quando o laboratório não tem foto', async () => {
    laboratorioModel.findFoto.mockResolvedValue({ foto_blob: null, foto_mime: null });

    await request(app).get('/api/laboratorios/5/foto').expect(404);
  });

  it('responde 404 quando o laboratório não existe', async () => {
    laboratorioModel.findFoto.mockResolvedValue(null);

    await request(app).get('/api/laboratorios/999/foto').expect(404);
  });

  it('responde 400 com ID inválido', async () => {
    await request(app).get('/api/laboratorios/abc/foto').expect(400);

    expect(laboratorioModel.findFoto).not.toHaveBeenCalled();
  });
});

describe('API DELETE /api/laboratorios/:id/foto', () => {
  it('Técnico remove a foto e recebe o laboratório atualizado', async () => {
    const semFoto = buildLaboratorio({ foto_url: null });
    laboratorioModel.findById.mockResolvedValue(buildLaboratorio());
    laboratorioModel.removeFoto.mockResolvedValue(semFoto);

    const res = await request(app)
      .delete('/api/laboratorios/5/foto')
      .set('Authorization', bearer(TECNICO))
      .expect(200);

    expect(res.body.data).toEqual(semFoto);
    expect(laboratorioModel.removeFoto).toHaveBeenCalledWith(5);
  });

  it('exige autenticação', async () => {
    await request(app).delete('/api/laboratorios/5/foto').expect(401);

    expect(laboratorioModel.removeFoto).not.toHaveBeenCalled();
  });

  it('nega ao Docente', async () => {
    await request(app)
      .delete('/api/laboratorios/5/foto')
      .set('Authorization', bearer(DOCENTE))
      .expect(403);

    expect(laboratorioModel.removeFoto).not.toHaveBeenCalled();
  });

  it('responde 404 quando o laboratório não existe', async () => {
    laboratorioModel.findById.mockResolvedValue(null);

    await request(app)
      .delete('/api/laboratorios/999/foto')
      .set('Authorization', bearer(COORDENACAO))
      .expect(404);

    expect(laboratorioModel.removeFoto).not.toHaveBeenCalled();
  });

  it('responde 400 com ID inválido', async () => {
    await request(app)
      .delete('/api/laboratorios/abc/foto')
      .set('Authorization', bearer(COORDENACAO))
      .expect(400);
  });
});
