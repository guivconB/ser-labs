import { MOCK_LABORATORIOS } from './laboratorios.mock.js';
import {
  atualizarLaboratorio,
  criarLaboratorio,
  desativarLaboratorio,
  getLaboratorio,
  getLaboratorios,
  reativarLaboratorio,
} from './laboratorioApi.js';
import { resetMockLaboratorios } from './laboratorioApi.mock.js';

// Com env.useMocks ligado (npm run dev) o cadastro roda em memória, sem backend.
jest.mock('@/shared/config/env.js', () => ({ env: { useMocks: true, dev: true } }));
// Sem a espera de 400 ms que simula a rede
jest.mock('@/shared/api', () => {
  const real = jest.requireActual('@/shared/api');
  return {
    ...real,
    mockResponse: (dados) => real.mockResponse(dados, { delay: 0 }),
    mockError: (mensagem, status) => real.mockError(mensagem, status, { delay: 0 }),
  };
});

const SAUDE = 1;
const TI = 2;
const NOVO = { area_id: TI, nome: 'Redes B', capacidade: 30, localizacao: 'Sala 9', descricao: '' };

beforeEach(() => resetMockLaboratorios());

describe('API de laboratórios com mocks (env.useMocks === true)', () => {
  describe('getLaboratorios', () => {
    it('sem filtros lista só os ativos, como o backend', async () => {
      const lista = await getLaboratorios();

      expect(lista).toHaveLength(MOCK_LABORATORIOS.filter((lab) => lab.ativo).length);
      expect(lista.every((lab) => lab.ativo)).toBe(true);
    });

    it('filtra por area_id', async () => {
      const lista = await getLaboratorios({ area_id: SAUDE });

      expect(lista.length).toBeGreaterThan(0);
      expect(lista.every((lab) => lab.area_codigo === 'SAUDE')).toBe(true);
    });

    it('ativo "todos" traz também os desativados e ativo false só eles', async () => {
      await desativarLaboratorio(1);

      const todos = await getLaboratorios({ ativo: 'todos' });
      const inativos = await getLaboratorios({ ativo: false });

      expect(todos).toHaveLength(MOCK_LABORATORIOS.length);
      expect(inativos.map((lab) => lab.id)).toEqual([1]);
    });
  });

  describe('getLaboratorio', () => {
    it('devolve o laboratório com os equipamentos', async () => {
      const lab = await getLaboratorio(1);

      expect(lab).toMatchObject({ id: 1, nome: 'Informática LAB 01' });
      expect(lab.equipamentos.length).toBeGreaterThan(0);
    });

    it('responde 404 quando não existe e 400 para id inválido', async () => {
      await expect(getLaboratorio(999)).rejects.toMatchObject({ status: 404 });
      await expect(getLaboratorio('abc')).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('criarLaboratorio', () => {
    it('cadastra ativo, com o código da área e opcionais vazios como null', async () => {
      const criado = await criarLaboratorio(NOVO);

      expect(criado).toMatchObject({
        nome: 'Redes B',
        area_id: TI,
        area_codigo: 'TI',
        capacidade: 30,
        localizacao: 'Sala 9',
        descricao: null,
        ativo: true,
      });
      expect((await getLaboratorios({ area_id: TI })).map((lab) => lab.id)).toContain(criado.id);
    });

    it('responde 409 para nome repetido na mesma área, sem diferenciar maiúsculas', async () => {
      await criarLaboratorio(NOVO);

      await expect(criarLaboratorio({ ...NOVO, nome: ' redes b ' })).rejects.toMatchObject({
        status: 409,
        message: 'Já existe um laboratório com este nome nesta área',
      });
    });

    it('aceita o mesmo nome em outra área', async () => {
      await criarLaboratorio(NOVO);

      await expect(criarLaboratorio({ ...NOVO, area_id: SAUDE })).resolves.toMatchObject({
        area_codigo: 'SAUDE',
      });
    });

    it('responde 400 para área que não existe', async () => {
      await expect(criarLaboratorio({ ...NOVO, area_id: 99 })).rejects.toMatchObject({
        status: 400,
      });
    });
  });

  describe('atualizarLaboratorio', () => {
    it('substitui os campos e mantém a área', async () => {
      const atualizado = await atualizarLaboratorio(1, {
        nome: 'Informática LAB 01 (novo)',
        capacidade: 40,
        localizacao: '',
        descricao: 'Nova descrição',
      });

      expect(atualizado).toMatchObject({
        id: 1,
        area_id: TI,
        nome: 'Informática LAB 01 (novo)',
        capacidade: 40,
        localizacao: null,
        descricao: 'Nova descrição',
      });
      expect((await getLaboratorio(1)).capacidade).toBe(40);
    });

    it('permite salvar sem mudar o nome (não conflita com ele mesmo)', async () => {
      await expect(
        atualizarLaboratorio(1, { nome: 'Informática LAB 01', capacidade: 45 }),
      ).resolves.toMatchObject({ capacidade: 45 });
    });

    it('responde 409 ao usar o nome de outro laboratório da área e 404 se não existe', async () => {
      await criarLaboratorio(NOVO);

      await expect(
        atualizarLaboratorio(1, { nome: 'Redes B', capacidade: 30 }),
      ).rejects.toMatchObject({ status: 409 });
      await expect(atualizarLaboratorio(999, NOVO)).rejects.toMatchObject({ status: 404 });
    });
  });

  describe('desativarLaboratorio e reativarLaboratorio', () => {
    it('desativa, some da lista padrão e volta ao reativar', async () => {
      await desativarLaboratorio(1);
      expect((await getLaboratorios()).map((lab) => lab.id)).not.toContain(1);

      const reativado = await reativarLaboratorio(1);

      expect(reativado).toMatchObject({ id: 1, ativo: true });
      expect((await getLaboratorios()).map((lab) => lab.id)).toContain(1);
    });

    it('desativar de novo responde 404 "já desativado"', async () => {
      await desativarLaboratorio(1);

      await expect(desativarLaboratorio(1)).rejects.toMatchObject({
        status: 404,
        message: 'Laboratório não encontrado ou já desativado',
      });
    });

    it('reativar quem já está ativo responde 404 "já ativo"', async () => {
      await expect(reativarLaboratorio(1)).rejects.toMatchObject({
        status: 404,
        message: 'Laboratório não encontrado ou já ativo',
      });
    });
  });
});
