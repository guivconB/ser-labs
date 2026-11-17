import { jest } from '@jest/globals';
import { createRes } from '../../helpers/factories.js';

jest.unstable_mockModule('../../../src/services/turmaServices.js', () => ({
  validateTurma: jest.fn(),
  // Função pura: fica com a regra de verdade (o resetMocks zeraria um jest.fn).
  isValidTurmaId: (id) => Number.isSafeInteger(id) && id > 0,
  getMinhasTurmas: jest.fn(),
  getTurmas: jest.fn(),
  createTurma: jest.fn(),
  updateTurma: jest.fn(),
  deleteTurma: jest.fn(),
}));

const turmaService = await import('../../../src/services/turmaServices.js');
const turmaController = await import('../../../src/controllers/turmaController.js');

describe('turmaController', () => {
  beforeEach(() => {
    turmaService.validateTurma.mockReturnValue({ data: { docente_id: 3, curso: 'TI' } });
  });

  it('lista turmas próprias e todas', async () => {
    turmaService.getMinhasTurmas.mockResolvedValue(['mine']);
    turmaService.getTurmas.mockResolvedValue(['all']);
    const mineRes = createRes();
    const allRes = createRes();

    await turmaController.listMinhasTurmas({ user: { id: 3 } }, mineRes);
    await turmaController.listTurmas({}, allRes);

    expect(mineRes.json).toHaveBeenCalledWith({ data: ['mine'] });
    expect(allRes.json).toHaveBeenCalledWith({ data: ['all'] });
  });

  it('cria turma e trata validação e docente inválido', async () => {
    turmaService.createTurma.mockResolvedValue({ id: 8 });
    const res = createRes();
    await turmaController.createTurma({ body: {} }, res);
    expect(res.status).toHaveBeenCalledWith(201);

    turmaService.validateTurma.mockReturnValueOnce({ error: 'curso é obrigatório' });
    const invalidRes = createRes();
    await turmaController.createTurma({ body: {} }, invalidRes);
    expect(invalidRes.status).toHaveBeenCalledWith(400);

    const error = Object.assign(new Error('docente inválido'), { code: 'INVALID_TURMA' });
    turmaService.createTurma.mockRejectedValueOnce(error);
    const docenteRes = createRes();
    await turmaController.createTurma({ body: {} }, docenteRes);
    expect(docenteRes.status).toHaveBeenCalledWith(400);

    turmaService.createTurma.mockRejectedValueOnce(new Error('falha interna'));
    await expect(turmaController.createTurma({ body: {} }, createRes())).rejects.toThrow(
      'falha interna',
    );
  });

  it('atualiza, retorna 404 e remove turma', async () => {
    turmaService.updateTurma.mockResolvedValueOnce({ id: 8 });
    const updateRes = createRes();
    await turmaController.updateTurma({ params: { id: '8' }, body: {} }, updateRes);
    expect(updateRes.status).toHaveBeenCalledWith(200);

    turmaService.updateTurma.mockResolvedValueOnce(null);
    const missingRes = createRes();
    await turmaController.updateTurma({ params: { id: '8' }, body: {} }, missingRes);
    expect(missingRes.status).toHaveBeenCalledWith(404);

    turmaService.updateTurma.mockRejectedValueOnce(new Error('falha interna'));
    await expect(
      turmaController.updateTurma({ params: { id: '8' }, body: {} }, createRes()),
    ).rejects.toThrow('falha interna');

    turmaService.deleteTurma.mockResolvedValueOnce(true);
    const deleteRes = createRes();
    await turmaController.deleteTurma({ params: { id: '8' } }, deleteRes);
    expect(deleteRes.status).toHaveBeenCalledWith(200);

    turmaService.deleteTurma.mockResolvedValueOnce(false);
    const missingDeleteRes = createRes();
    await turmaController.deleteTurma({ params: { id: '8' } }, missingDeleteRes);
    expect(missingDeleteRes.status).toHaveBeenCalledWith(404);
  });

  it.each(['abc', '0', '-1', '1.5', ''])(
    'responde 400 com ID "%s" sem chamar o serviço',
    async (id) => {
      const updateRes = createRes();
      await turmaController.updateTurma({ params: { id }, body: {} }, updateRes);
      expect(updateRes.status).toHaveBeenCalledWith(400);

      const deleteRes = createRes();
      await turmaController.deleteTurma({ params: { id } }, deleteRes);
      expect(deleteRes.status).toHaveBeenCalledWith(400);

      expect(turmaService.updateTurma).not.toHaveBeenCalled();
      expect(turmaService.deleteTurma).not.toHaveBeenCalled();
    },
  );
});
