import { ApiError } from '@/shared/api';
import { interpretarErroDoBackend, validarLaboratorio } from './validacao.js';

const VALIDO = {
  areaId: '1',
  nome: '  Anatomia 1 ',
  capacidade: '35',
  localizacao: '',
  descricao: '',
};

describe('validarLaboratorio', () => {
  it('aceita um formulário válido e devolve os dados no formato do backend', () => {
    const { erros, dados } = validarLaboratorio(VALIDO);

    expect(erros).toEqual({});
    expect(dados).toEqual({
      area_id: 1,
      nome: 'Anatomia 1',
      capacidade: 35,
      localizacao: null,
      descricao: null,
    });
  });

  it('na edição não exige nem envia a área', () => {
    const { erros, dados } = validarLaboratorio({ ...VALIDO, areaId: '' }, { exigeArea: false });

    expect(erros).toEqual({});
    expect(dados).not.toHaveProperty('area_id');
  });

  it('exige área, nome e capacidade', () => {
    const { erros, dados } = validarLaboratorio({ areaId: '', nome: '  ', capacidade: '' });

    expect(dados).toBeNull();
    expect(erros).toEqual({
      areaId: 'Selecione a área do laboratório.',
      nome: 'Informe o nome do laboratório.',
      capacidade: 'Informe a capacidade.',
    });
  });

  it('limita o nome a 100 caracteres, o local a 120 e a descrição a 2000', () => {
    const { erros } = validarLaboratorio({
      ...VALIDO,
      nome: 'n'.repeat(101),
      localizacao: 'l'.repeat(121),
      descricao: 'd'.repeat(2001),
    });

    expect(erros.nome).toMatch(/100/);
    expect(erros.localizacao).toMatch(/120/);
    expect(erros.descricao).toMatch(/2000/);
  });

  it('aceita os limites exatos', () => {
    const { erros } = validarLaboratorio({
      ...VALIDO,
      nome: 'n'.repeat(100),
      localizacao: 'l'.repeat(120),
      descricao: 'd'.repeat(2000),
      capacidade: '65535',
    });

    expect(erros).toEqual({});
  });

  it.each(['0', '-3', '1.5', '2,5', 'abc', '65536', '1e3'])(
    'recusa a capacidade "%s" (inteiro entre 1 e 65535)',
    (capacidade) => {
      const { erros } = validarLaboratorio({ ...VALIDO, capacidade });

      expect(erros.capacidade).toMatch(/inteiro entre 1 e 65535/);
    },
  );

  it('aceita capacidade como número', () => {
    expect(validarLaboratorio({ ...VALIDO, capacidade: 20 }).dados.capacidade).toBe(20);
  });
});

describe('interpretarErroDoBackend', () => {
  it('409 vira erro no campo nome', () => {
    const erro = new ApiError('Já existe um laboratório com este nome nesta área', 409);

    expect(interpretarErroDoBackend(erro)).toEqual({
      campo: 'nome',
      mensagem: 'Já existe um laboratório com este nome nesta área.',
    });
  });

  it.each([
    ['nome deve ter no máximo 100 caracteres', 'nome'],
    ['capacidade deve ser um número inteiro entre 1 e 65535', 'capacidade'],
    ['localizacao deve ter no máximo 120 caracteres', 'localizacao'],
    ['descricao deve ter no máximo 2000 caracteres', 'descricao'],
    ['area_id inválido', 'areaId'],
    ['Área não encontrada', 'areaId'],
    ['nome, area_id e capacidade são obrigatórios', 'geral'],
    ['A área de um laboratório não pode ser alterada', 'geral'],
  ])('400 "%s" vai para %s', (mensagem, campo) => {
    expect(interpretarErroDoBackend(new ApiError(mensagem, 400))).toEqual({ campo, mensagem });
  });

  it('outros erros vão para o topo com a mensagem original', () => {
    expect(interpretarErroDoBackend(new ApiError('Acesso negado', 403))).toEqual({
      campo: 'geral',
      mensagem: 'Acesso negado',
    });
  });

  it('sem mensagem usa um texto padrão', () => {
    expect(interpretarErroDoBackend(null).campo).toBe('geral');
  });
});
