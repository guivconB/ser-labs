import { del, get, post, put } from '@/shared/api';
import {
  ORDEM_DIAS_SEMANA,
  TURMAS_ENDPOINT,
  adaptarTurma,
  createTurma,
  deactivateTurma,
  desadaptarTurma,
  getMinhasTurmas,
  listTurmas,
  ordenarDiasSemana,
  reativarTurma,
  updateTurma,
} from './turmaApi.js';

jest.mock('@/shared/api', () => {
  const actual = jest.requireActual('@/shared/api');
  return {
    ...actual,
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    del: jest.fn(),
  };
});

describe('API de turmas (turmaApi.js - backend real)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Funções utilitárias e adaptadores', () => {
    it('ordenarDiasSemana ordena dias e junta em string', () => {
      expect(ordenarDiasSemana(['SEX', 'SEG', 'QUA'])).toBe('SEG,QUA,SEX');
      expect(ordenarDiasSemana('SAB,TER')).toBe('TER,SAB');
      expect(ordenarDiasSemana(null)).toBeNull();
      expect(ordenarDiasSemana([])).toBeNull();
      expect(ORDEM_DIAS_SEMANA).toEqual(['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']);
    });

    it('adaptarTurma mapeia propriedades do backend para o formato do front', () => {
      const backendTurma = {
        id: 1,
        turma: 'TURMA-A',
        horario: '08:00 - 09:40',
        dias_semana: 'SEG,QUA',
        ativo: 1,
      };

      const adaptada = adaptarTurma(backendTurma);
      expect(adaptada.codigo).toBe('TURMA-A');
      expect(adaptada.horario_inicio).toBe('08:00');
      expect(adaptada.horario_fim).toBe('09:40');
      expect(adaptada.dias_semana).toEqual(['SEG', 'QUA']);
      expect(adaptada.ativa).toBe(true);
    });

    it('desadaptarTurma mapeia propriedades do front para o payload do backend', () => {
      const frontTurma = {
        docente_id: 2,
        curso: 'Enfermagem',
        disciplina: 'Semiologia',
        periodo: '3º',
        codigo: 'ENF030TNA',
        qtd_alunos: '35',
        turno: 'TARDE',
        modalidade: 'PRESENCIAL',
        horario_inicio: '13:00',
        horario_fim: '15:40',
        dias_semana: ['SEX'],
        ativa: true,
      };

      const payload = desadaptarTurma(frontTurma);
      expect(payload).toEqual({
        docente_id: 2,
        curso: 'Enfermagem',
        disciplina: 'Semiologia',
        periodo: '3º',
        turma: 'ENF030TNA',
        qtd_alunos: 35,
        lider: null,
        turno: 'TARDE',
        modalidade: 'PRESENCIAL',
        horario: '13:00-15:40',
        dias_semana: 'SEX',
        ativo: true,
      });
    });
  });

  describe('getMinhasTurmas', () => {
    it('chama GET /api/turmas/minhas e adapta os itens retornados', async () => {
      get.mockResolvedValue({
        data: [
          {
            id: 1,
            turma: 'ENF01',
            horario_inicio: '08:00',
            horario_fim: '09:40',
            dias_semana: 'SEG,TER',
            ativo: 1,
          },
        ],
      });

      const res = await getMinhasTurmas();

      expect(get).toHaveBeenCalledWith('/api/turmas/minhas');
      expect(res).toHaveLength(1);
      expect(res[0].codigo).toBe('ENF01');
      expect(res[0].ativa).toBe(true);
    });
  });

  describe('listTurmas', () => {
    it('chama GET /api/turmas e aplica filtros opcionais em memória', async () => {
      get.mockResolvedValue([
        { id: 1, turma: 'TI01', curso: 'Sistemas', turno: 'NOITE', ativo: true },
        { id: 2, turma: 'ENF01', curso: 'Enfermagem', turno: 'MANHA', ativo: false },
      ]);

      const todas = await listTurmas();
      expect(get).toHaveBeenCalledWith(TURMAS_ENDPOINT);
      expect(todas).toHaveLength(2);

      const filtradasPorBusca = await listTurmas({ busca: 'sistemas' });
      expect(filtradasPorBusca).toHaveLength(1);
      expect(filtradasPorBusca[0].codigo).toBe('TI01');

      const filtradasPorTurno = await listTurmas({ turno: 'MANHA' });
      expect(filtradasPorTurno).toHaveLength(1);
      expect(filtradasPorTurno[0].codigo).toBe('ENF01');

      const filtradasPorAtiva = await listTurmas({ ativa: true });
      expect(filtradasPorAtiva).toHaveLength(1);
      expect(filtradasPorAtiva[0].codigo).toBe('TI01');
    });
  });

  describe('createTurma', () => {
    it('chama POST /api/turmas com payload convertido e adapta resposta', async () => {
      post.mockResolvedValue({
        data: {
          id: 10,
          docente_id: 2,
          curso: 'Enfermagem',
          disciplina: 'Semiologia',
          periodo: '3º',
          turma: 'ENF030TNA',
          qtd_alunos: 35,
          lider: null,
          turno: 'TARDE',
          modalidade: 'PRESENCIAL',
          horario: '13:00-15:40',
          dias_semana: 'SEX',
          ativo: true,
        },
      });

      const resultado = await createTurma({
        docente_id: 2,
        curso: 'Enfermagem',
        disciplina: 'Semiologia',
        periodo: '3º',
        codigo: 'ENF030TNA',
        qtd_alunos: 35,
        turno: 'TARDE',
        modalidade: 'PRESENCIAL',
        horario_inicio: '13:00',
        horario_fim: '15:40',
        dias_semana: ['SEX'],
      });

      expect(post).toHaveBeenCalledWith(TURMAS_ENDPOINT, {
        docente_id: 2,
        curso: 'Enfermagem',
        disciplina: 'Semiologia',
        periodo: '3º',
        turma: 'ENF030TNA',
        qtd_alunos: 35,
        lider: null,
        turno: 'TARDE',
        modalidade: 'PRESENCIAL',
        horario: '13:00-15:40',
        dias_semana: 'SEX',
      });
      expect(resultado.id).toBe(10);
      expect(resultado.codigo).toBe('ENF030TNA');
      expect(resultado.horario_inicio).toBe('13:00');
      expect(resultado.horario_fim).toBe('15:40');
      expect(resultado.dias_semana).toEqual(['SEX']);
    });

    it('propaga erro 400 da requisição real', async () => {
      post.mockRejectedValue(new Error('curso é obrigatório'));

      await expect(createTurma({ curso: '', codigo: 'XYZ', docente_id: 1 })).rejects.toThrow(
        'curso é obrigatório',
      );
    });
  });

  describe('updateTurma', () => {
    it('chama PUT /api/turmas/:id com corpo de substituição completa', async () => {
      put.mockResolvedValue({
        data: {
          id: 5,
          docente_id: 2,
          curso: 'Biomedicina',
          disciplina: 'Anatomia Humana',
          periodo: '2º',
          turma: 'BIO020MNA',
          qtd_alunos: 70,
          lider: 'Beatriz',
          turno: 'MANHA',
          modalidade: 'PRESENCIAL',
          horario: '07:30-10:15',
          dias_semana: 'TER,QUI',
          ativo: true,
        },
      });

      const resultado = await updateTurma(5, {
        docente_id: 2,
        curso: 'Biomedicina',
        disciplina: 'Anatomia Humana',
        periodo: '2º',
        codigo: 'BIO020MNA',
        qtd_alunos: 70,
        lider: 'Beatriz',
        turno: 'MANHA',
        modalidade: 'PRESENCIAL',
        horario_inicio: '07:30',
        horario_fim: '10:15',
        dias_semana: ['TER', 'QUI'],
        ativa: true,
      });

      expect(put).toHaveBeenCalledWith(
        `${TURMAS_ENDPOINT}/5`,
        expect.objectContaining({
          docente_id: 2,
          turma: 'BIO020MNA',
          qtd_alunos: 70,
          ativo: true,
        }),
      );
      expect(resultado.codigo).toBe('BIO020MNA');
    });

    it('rejeita com 400 para ID inválido', async () => {
      await expect(updateTurma('invalido', {})).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
    });

    it('propaga erro 404 para turma inexistente', async () => {
      put.mockRejectedValue(new Error('Turma não encontrada'));

      await expect(updateTurma(999, { docente_id: 2, curso: 'X', codigo: 'Y' })).rejects.toThrow(
        'Turma não encontrada',
      );
    });
  });

  describe('deactivateTurma e reativarTurma', () => {
    it('deactivateTurma chama DELETE /api/turmas/:id', async () => {
      del.mockResolvedValue({ message: 'Turma removida com sucesso' });

      const res = await deactivateTurma(7);
      expect(del).toHaveBeenCalledWith(`${TURMAS_ENDPOINT}/7`);
      expect(res.message).toBe('Turma removida com sucesso');
    });

    it('deactivateTurma rejeita com 400 se ID for inválido', async () => {
      await expect(deactivateTurma(null)).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
    });

    it('reativarTurma chama PUT /api/turmas/:id com ativo: true e demais campos', async () => {
      put.mockResolvedValue({
        data: {
          id: 7,
          docente_id: 2,
          curso: 'Farmácia',
          disciplina: 'Bromatologia',
          periodo: '7º',
          turma: 'FAR070INA',
          qtd_alunos: 28,
          lider: 'Camila',
          turno: 'NOITE',
          modalidade: 'PRESENCIAL',
          horario: '18:30-20:10',
          dias_semana: 'QUI',
          ativo: true,
        },
      });

      const res = await reativarTurma(7, {
        docente_id: 2,
        curso: 'Farmácia',
        disciplina: 'Bromatologia',
        periodo: '7º',
        codigo: 'FAR070INA',
        qtd_alunos: 28,
        lider: 'Camila',
        turno: 'NOITE',
        modalidade: 'PRESENCIAL',
        horario_inicio: '18:30',
        horario_fim: '20:10',
        dias_semana: ['QUI'],
        ativa: false,
      });

      expect(put).toHaveBeenCalledWith(
        `${TURMAS_ENDPOINT}/7`,
        expect.objectContaining({
          turma: 'FAR070INA',
          ativo: true,
        }),
      );
      expect(res.ativa).toBe(true);
      expect(res.codigo).toBe('FAR070INA');
    });

    it('reativarTurma rejeita com 400 se ID for inválido', async () => {
      await expect(reativarTurma(0)).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
    });
  });
});
