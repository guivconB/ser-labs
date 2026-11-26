import { jest } from '@jest/globals';

jest.unstable_mockModule('../../../src/models/unidadeModel.js', () => ({
  findByUsuario: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
}));

const unidadeModel = await import('../../../src/models/unidadeModel.js');
const unidadeService = await import('../../../src/services/unidadeServices.js');

describe('unidadeServices', () => {
  describe('validateUnidade', () => {
    const valida = {
      codigo: 'mao',
      nome: ' Unidade Manaus ',
      cidade: ' Manaus ',
      uf: 'am',
      timezone: 'America/Manaus',
    };

    it('normaliza campos válidos e aplica padrão de timezone e instituição', () => {
      const { data, error } = unidadeService.validateUnidade(valida);
      expect(error).toBeUndefined();
      expect(data).toEqual({
        instituicao_id: 1,
        codigo: 'MAO',
        nome: 'Unidade Manaus',
        cidade: 'Manaus',
        uf: 'AM',
        timezone: 'America/Manaus',
      });

      const semTz = unidadeService.validateUnidade({ ...valida, timezone: '' });
      expect(semTz.data.timezone).toBe('America/Maceio');

      const partialSemTz = unidadeService.validateUnidade(
        { codigo: 'mao', nome: 'Unidade Manaus', cidade: 'Manaus', uf: 'AM' },
        { partial: true },
      );
      expect(partialSemTz.error).toBeUndefined();
      expect(partialSemTz.data.timezone).toBeUndefined();

      const partialTzVazio = unidadeService.validateUnidade(
        { ...valida, timezone: '' },
        { partial: true },
      );
      expect(partialTzVazio.error).toMatch(/timezone inválido/);
    });

    it.each([
      ['corpo inválido', null, /Dados da unidade inválidos/],
      ['faltando obrigatórios', { codigo: 'AJU' }, /obrigatórios/],
      ['código inválido', { ...valida, codigo: 'AJU @!' }, /alfanuméricos/],
      ['nome longo demais', { ...valida, nome: 'x'.repeat(121) }, /no máximo 120/],
      ['cidade longa demais', { ...valida, cidade: 'x'.repeat(81) }, /no máximo 80/],
      ['UF inválida', { ...valida, uf: 'SERGIPE' }, /2 letras/],
      ['timezone inválido', { ...valida, timezone: 'Continente/CidadeFalsa' }, /timezone inválido/],
      ['instituicao_id inválido', { ...valida, instituicao_id: 0 }, /instituicao_id inválido/],
      ['ativo não booleano', { ...valida, ativo: 'sim' }, /booleano/, { partial: true }],
    ])('rejeita %s', (_caso, body, regex, opts = {}) => {
      const { error } = unidadeService.validateUnidade(body, opts);
      expect(error).toMatch(regex);
    });
  });

  it('delega operações de leitura, criação e atualização para unidadeModel', async () => {
    unidadeModel.findByUsuario.mockResolvedValue([{ id: 1 }]);
    await expect(unidadeService.getMinhasUnidades(3)).resolves.toEqual([{ id: 1 }]);

    unidadeModel.findAll.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    await expect(unidadeService.getUnidades({ ativo: true })).resolves.toHaveLength(2);

    unidadeModel.findById.mockResolvedValue({ id: 1, ativo: true });
    await expect(unidadeService.getUnidadeById(1)).resolves.toEqual({ id: 1, ativo: true });

    unidadeModel.create.mockResolvedValue({ id: 2, codigo: 'MAO' });
    await expect(unidadeService.createUnidade({ codigo: 'MAO' })).resolves.toEqual({
      id: 2,
      codigo: 'MAO',
    });

    unidadeModel.findById.mockResolvedValueOnce(null);
    await expect(unidadeService.updateUnidade(99, { nome: 'X' })).resolves.toBeNull();

    unidadeModel.findById.mockResolvedValueOnce({
      id: 2,
      timezone: 'America/Manaus',
      ativo: true,
    });
    unidadeModel.updateById.mockResolvedValueOnce({
      id: 2,
      nome: 'Atualizada',
      timezone: 'America/Manaus',
      ativo: true,
    });
    await expect(unidadeService.updateUnidade(2, { nome: 'Atualizada' })).resolves.toEqual({
      id: 2,
      nome: 'Atualizada',
      timezone: 'America/Manaus',
      ativo: true,
    });
    expect(unidadeModel.updateById).toHaveBeenCalledWith(
      2,
      expect.objectContaining({
        nome: 'Atualizada',
        timezone: 'America/Manaus',
        ativo: true,
      }),
    );

    unidadeModel.findAll.mockResolvedValueOnce([{ id: 1, codigo: 'AJU' }]);
    const minhasAdmin = await unidadeService.getMinhasUnidades(99, 'ADMIN');
    expect(minhasAdmin[0]).toMatchObject({ perfil: 'ADMIN', padrao: true });
  });

  describe('validateVinculo', () => {
    it.each([
      ['corpo inválido', null, /Dados do vínculo/],
      ['usuario_id inválido', { usuario_id: 0, perfil: 'DOCENTE' }, /usuario_id inválido/],
      ['perfil inválido', { usuario_id: 2, perfil: 'ADMIN' }, /perfil inválido/],
      ['area_id inválida', { usuario_id: 2, perfil: 'TECNICO', area_id: -1 }, /area_id inválido/],
      ['TECNICO sem area_id', { usuario_id: 2, perfil: 'TECNICO' }, /area_id é obrigatório/],
      [
        'padrao não booleano',
        { usuario_id: 2, perfil: 'DOCENTE', padrao: 'sim' },
        /padrao deve ser booleano/,
      ],
      [
        'ativo não booleano',
        { usuario_id: 2, perfil: 'DOCENTE', ativo: 'nao' },
        /ativo deve ser booleano/,
      ],
    ])('rejeita %s', (_caso, body, regex) => {
      const { error } = unidadeService.validateVinculo(body);
      expect(error).toMatch(regex);
    });

    it('aceita vínculo válido de TECNICO com area_id', () => {
      const { data, error } = unidadeService.validateVinculo({
        usuario_id: 2,
        perfil: 'tecnico',
        area_id: 1,
        padrao: true,
        ativo: true,
      });
      expect(error).toBeUndefined();
      expect(data).toEqual({
        usuario_id: 2,
        perfil: 'TECNICO',
        area_id: 1,
        padrao: true,
        ativo: true,
      });
    });
  });
});
