import { del, get, post, put } from '@/shared/api';
import { clearSession, saveSession } from '@/shared/lib';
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
  resetMockTurmas,
  updateTurma,
} from './turmaApi.js';
import { MOCK_TURMAS } from './turmas.mock.js';
import { DIAS_SEMANA, MODALIDADES, TURNOS } from '../model/constants.js';

jest.mock('@/shared/config/env.js', () => ({
  env: { useMocks: true, dev: true },
}));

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

const CHAVES_ESPERADAS = [
  'id',
  'curso',
  'disciplina',
  'periodo',
  'codigo',
  'qtd_alunos',
  'lider',
  'turno',
  'modalidade',
  'horario_inicio',
  'horario_fim',
  'dias_semana',
  'docente_id',
  'ativa',
];

describe('API de turmas (turmaApi.js)', () => {
  beforeEach(() => {
    resetMockTurmas();
    jest.clearAllMocks();
  });

  describe('Formato dos dados e MOCK_TURMAS', () => {
    it('todas as turmas contêm exatamente o conjunto de chaves exigido pela PO', () => {
      expect(MOCK_TURMAS.length).toBeGreaterThanOrEqual(8);

      for (const turma of MOCK_TURMAS) {
        expect(Object.keys(turma).sort()).toEqual([...CHAVES_ESPERADAS].sort());
        expect(['MANHA', 'TARDE', 'NOITE']).toContain(turma.turno);
        expect(['PRESENCIAL', 'HIBRIDA', 'EAD']).toContain(turma.modalidade);
        expect(turma.horario_inicio).toMatch(/^\d{2}:\d{2}$/);
        expect(turma.horario_fim).toMatch(/^\d{2}:\d{2}$/);
        expect(Array.isArray(turma.dias_semana)).toBe(true);
        expect(turma.dias_semana.length).toBeGreaterThan(0);
        expect(typeof turma.ativa).toBe('boolean');
      }
    });

    it('contém os casos específicos úteis para o Wizard de agendamento', () => {
      const qtds = MOCK_TURMAS.map((t) => t.qtd_alunos);
      expect(qtds).toContain(30);
      expect(qtds).toContain(35);
      expect(qtds).toContain(36);
      expect(qtds).toContain(45);
      expect(qtds).toContain(70);
      expect(qtds).toContain(71);

      const inativa = MOCK_TURMAS.find((t) => t.ativa === false);
      expect(inativa).toBeDefined();

      const outroDocente = MOCK_TURMAS.find((t) => t.docente_id !== 2);
      expect(outroDocente).toBeDefined();
    });
  });

  describe('getMinhasTurmas (mock)', () => {
    afterEach(() => {
      clearSession();
    });

    it('retorna apenas turmas ativas do docente logado obtido da sessão', async () => {
      saveSession({ token: 'mock-token', user: { id: 2, nome: 'Docente', perfil: 'DOCENTE' } });
      const minhas = await getMinhasTurmas();

      expect(minhas.length).toBeGreaterThan(0);
      expect(minhas.every((t) => t.docente_id === 2 && t.ativa === true)).toBe(true);
      expect(minhas.some((t) => t.codigo === 'FAR070INA')).toBe(false);
      expect(minhas.some((t) => t.docente_id === 3)).toBe(false);
    });

    it('permite filtrar turmas ativas de outro docente quando passado explicitamente', async () => {
      const turmasDocente3 = await getMinhasTurmas(3);
      expect(turmasDocente3.length).toBeGreaterThan(0);
      expect(turmasDocente3.every((t) => t.docente_id === 3 && t.ativa === true)).toBe(true);
    });

    it('rejeita com 400 se docenteId não for informado e não houver usuário na sessão', async () => {
      clearSession();
      await expect(getMinhasTurmas()).rejects.toMatchObject({
        status: 400,
        message: 'ID do docente é obrigatório',
      });
    });
  });

  describe('listTurmas (mock)', () => {
    it('lista todas as turmas cadastradas pela Coordenação', async () => {
      const todas = await listTurmas();
      expect(todas.length).toBe(MOCK_TURMAS.length);
    });

    it('filtra por termo de busca', async () => {
      const filtradas = await listTurmas({ busca: 'Farmacotécnica' });
      expect(filtradas).toHaveLength(1);
      expect(filtradas[0].disciplina).toBe('Farmacotécnica');
    });

    it('filtra por turno e por estado ativo/inativo', async () => {
      const inativas = await listTurmas({ ativa: false });
      expect(inativas.length).toBeGreaterThan(0);
      expect(inativas.every((t) => t.ativa === false)).toBe(true);

      const noite = await listTurmas({ turno: 'NOITE' });
      expect(noite.length).toBeGreaterThan(0);
      expect(noite.every((t) => t.turno === 'NOITE')).toBe(true);
    });
  });

  describe('createTurma (mock)', () => {
    const dadosValidos = {
      curso: 'Odontologia',
      disciplina: 'Endodontia',
      periodo: '5º',
      codigo: 'ODO050NNA',
      qtd_alunos: 25,
      lider: 'Marina Lima',
      turno: 'NOITE',
      modalidade: 'PRESENCIAL',
      horario_inicio: '18:30',
      horario_fim: '20:10',
      dias_semana: ['SEG', 'QUA'],
      docente_id: 2,
    };

    it('cadastra uma nova turma com sucesso', async () => {
      const nova = await createTurma(dadosValidos);
      expect(nova.id).toBeDefined();
      expect(nova.curso).toBe('Odontologia');
      expect(nova.codigo).toBe('ODO050NNA');
      expect(nova.ativa).toBe(true);
    });

    it('rejeita cadastro com campos obrigatórios ausentes', async () => {
      const semCurso = { ...dadosValidos, curso: '' };
      await expect(createTurma(semCurso)).rejects.toMatchObject({
        status: 400,
        message: 'O campo curso é obrigatório',
      });
    });

    it('rejeita cadastro com quantidade de alunos inválida (0 ou negativo)', async () => {
      const qtdZero = { ...dadosValidos, qtd_alunos: 0 };
      await expect(createTurma(qtdZero)).rejects.toMatchObject({
        status: 400,
        message: 'A quantidade de alunos deve ser um inteiro maior que zero',
      });
    });

    it('rejeita cadastro com turno inválido', async () => {
      const turnoInvalido = { ...dadosValidos, turno: 'MADRUGADA' };
      await expect(createTurma(turnoInvalido)).rejects.toMatchObject({
        status: 400,
      });
    });

    it('rejeita cadastro com modalidade inválida', async () => {
      const modalidadeInvalida = { ...dadosValidos, modalidade: 'REMOTO' };
      await expect(createTurma(modalidadeInvalida)).rejects.toMatchObject({
        status: 400,
      });
    });

    it('rejeita dias da semana repetidos com status 400', async () => {
      const diasRepetidos = { ...dadosValidos, dias_semana: ['SEG', 'QUA', 'SEG'] };
      await expect(createTurma(diasRepetidos)).rejects.toMatchObject({
        status: 400,
        message: 'A turma não pode conter dias da semana repetidos',
      });
    });

    it('rejeita cadastro com dias_semana vazio', async () => {
      const semDias = { ...dadosValidos, dias_semana: [] };
      await expect(createTurma(semDias)).rejects.toMatchObject({
        status: 400,
        message: 'A turma deve ter ao menos um dia da semana selecionado',
      });
    });

    it('rejeita cadastro com horario_fim menor ou igual a horario_inicio', async () => {
      const horarioInvalido = {
        ...dadosValidos,
        horario_inicio: '19:00',
        horario_fim: '18:30',
      };
      await expect(createTurma(horarioInvalido)).rejects.toMatchObject({
        status: 400,
        message: 'O horário de término deve ser posterior ao horário de início',
      });
    });

    it('rejeita cadastro com código duplicado (409)', async () => {
      const codigoExistente = { ...dadosValidos, codigo: 'FAR060NNA' };
      await expect(createTurma(codigoExistente)).rejects.toMatchObject({
        status: 409,
      });
    });
  });

  describe('updateTurma (mock)', () => {
    it('atualiza uma turma existente com sucesso', async () => {
      const atualizada = await updateTurma(1, { qtd_alunos: 34, lider: 'Novo Líder' });
      expect(atualizada.id).toBe(1);
      expect(atualizada.qtd_alunos).toBe(34);
      expect(atualizada.lider).toBe('Novo Líder');
    });

    it('permite manter o mesmo código da própria turma na atualização', async () => {
      const atualizada = await updateTurma(1, { codigo: 'FAR060NNA', qtd_alunos: 32 });
      expect(atualizada.codigo).toBe('FAR060NNA');
      expect(atualizada.qtd_alunos).toBe(32);
    });

    it('rejeita atualização para código já usado por outra turma (409)', async () => {
      await expect(updateTurma(1, { codigo: 'ENF030TNA' })).rejects.toMatchObject({
        status: 409,
      });
    });

    it('rejeita atualização para ID inválido com 400', async () => {
      await expect(updateTurma({ id: 1 }, { qtd_alunos: 25 })).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
    });

    it('rejeita atualização para ID inexistente com 404', async () => {
      await expect(updateTurma(999, { qtd_alunos: 25 })).rejects.toMatchObject({
        status: 404,
        message: 'Turma não encontrada',
      });
    });
  });

  describe('deactivateTurma e reativarTurma (mock)', () => {
    it('marca a turma como inativa e depois reativa', async () => {
      const desativada = await deactivateTurma(1);
      expect(desativada.id).toBe(1);
      expect(desativada.ativa).toBe(false);

      const reativada = await reativarTurma(1);
      expect(reativada.id).toBe(1);
      expect(reativada.ativa).toBe(true);
    });

    it('rejeita reativação com 400 para ID inválido e 404 para inexistente', async () => {
      await expect(reativarTurma('invalido')).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(reativarTurma(999)).rejects.toMatchObject({
        status: 404,
        message: 'Turma não encontrada',
      });
    });
  });

  describe('Constantes exportadas', () => {
    it('TURNOS possui rótulos amigáveis em pt-BR', () => {
      expect(TURNOS.MANHA).toBe('Manhã');
      expect(TURNOS.TARDE).toBe('Tarde');
      expect(TURNOS.NOITE).toBe('Noite');
    });

    it('MODALIDADES possui rótulos amigáveis em pt-BR', () => {
      expect(MODALIDADES.PRESENCIAL).toBe('Presencial');
      expect(MODALIDADES.HIBRIDA).toBe('Híbrida');
      expect(MODALIDADES.EAD).toBe('EAD');
    });

    it('DIAS_SEMANA possui dias de SEG a SAB com rótulos amigáveis em pt-BR', () => {
      expect(DIAS_SEMANA.SEG).toBe('Segunda-feira');
      expect(DIAS_SEMANA.TER).toBe('Terça-feira');
      expect(DIAS_SEMANA.QUA).toBe('Quarta-feira');
      expect(DIAS_SEMANA.QUI).toBe('Quinta-feira');
      expect(DIAS_SEMANA.SEX).toBe('Sexta-feira');
      expect(DIAS_SEMANA.SAB).toBe('Sábado');
    });
  });

  describe('Conversões de formato: adaptarTurma, desadaptarTurma e ordenarDiasSemana', () => {
    it('ordenarDiasSemana ordena na sequência de segunda a sábado e junta por vírgula', () => {
      expect(ordenarDiasSemana(['SEX', 'SEG', 'TER'])).toBe('SEG,TER,SEX');
      expect(ordenarDiasSemana(['SAB', 'QUI', 'QUA'])).toBe('QUA,QUI,SAB');
      expect(ordenarDiasSemana('TER,SEG')).toBe('SEG,TER');
      expect(ordenarDiasSemana([])).toBeNull();
      expect(ordenarDiasSemana(null)).toBeNull();
      expect(ORDEM_DIAS_SEMANA).toEqual(['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']);
    });

    it('adaptarTurma converte horario e dias_semana string vindos do backend', () => {
      const raw = {
        id: 10,
        docente_id: 2,
        turma: 'CC040NNA',
        curso: 'Ciência da Computação',
        disciplina: 'Engenharia de Software',
        periodo: '4º',
        qtd_alunos: 45,
        lider: 'Carlos',
        turno: 'NOITE',
        modalidade: 'PRESENCIAL',
        horario: '18:30-20:10',
        dias_semana: 'SEG,QUA',
        ativo: 1,
      };

      const adaptada = adaptarTurma(raw);
      expect(adaptada.codigo).toBe('CC040NNA');
      expect(adaptada.turma).toBe('CC040NNA');
      expect(adaptada.horario_inicio).toBe('18:30');
      expect(adaptada.horario_fim).toBe('20:10');
      expect(adaptada.dias_semana).toEqual(['SEG', 'QUA']);
      expect(adaptada.ativa).toBe(true);
    });

    it('desadaptarTurma converte formulário do frontend para o corpo do backend', () => {
      const formFront = {
        codigo: ' FAR060NNA ',
        curso: ' Farmácia ',
        disciplina: ' Farmacotécnica ',
        periodo: ' 6º ',
        qtd_alunos: '30',
        lider: ' Ana Paula ',
        turno: 'noite',
        modalidade: 'presencial',
        horario_inicio: '18:30',
        horario_fim: '20:10',
        dias_semana: ['QUA', 'SEG'],
        docente_id: '2',
        ativa: true,
      };

      const payload = desadaptarTurma(formFront);
      expect(payload).toEqual({
        docente_id: 2,
        curso: 'Farmácia',
        disciplina: 'Farmacotécnica',
        periodo: '6º',
        turma: 'FAR060NNA',
        qtd_alunos: 30,
        lider: 'Ana Paula',
        turno: 'NOITE',
        modalidade: 'PRESENCIAL',
        horario: '18:30-20:10',
        dias_semana: 'SEG,QUA',
        ativo: true,
      });
    });

    it('desadaptarTurma trata campos opcionais vazios como null', () => {
      const formMinimo = {
        turma: 'CC010',
        curso: 'Computação',
        disciplina: '',
        periodo: null,
        qtd_alunos: 20,
        lider: '   ',
        horario_inicio: '',
        horario_fim: '',
        dias_semana: [],
        docente_id: 5,
      };

      const payload = desadaptarTurma(formMinimo);
      expect(payload.disciplina).toBeNull();
      expect(payload.periodo).toBeNull();
      expect(payload.lider).toBeNull();
      expect(payload.horario).toBeNull();
      expect(payload.dias_semana).toBeNull();
      expect(payload.turma).toBe('CC010');
      expect(payload.ativo).toBeUndefined();
    });
  });

  describe('Modo Real (useMocks: false): chamadas HTTP, URLs, métodos e erros', () => {
    it('listTurmas chama GET /api/turmas e aplica filtros do front', async () => {
      get.mockResolvedValue({
        data: [
          {
            id: 1,
            turma: 'FAR060NNA',
            curso: 'Farmácia',
            disciplina: 'Farmacotécnica',
            horario: '18:30-20:10',
            dias_semana: 'SEG',
            turno: 'NOITE',
            ativo: true,
          },
          {
            id: 2,
            turma: 'FAR070INA',
            curso: 'Farmácia',
            disciplina: 'Bromatologia',
            horario: '18:30-20:10',
            dias_semana: 'QUI',
            turno: 'NOITE',
            ativo: false,
          },
        ],
      });

      const todas = await listTurmas({}, { useMocks: false });
      expect(get).toHaveBeenCalledWith(TURMAS_ENDPOINT);
      expect(todas).toHaveLength(2);
      expect(todas[0].codigo).toBe('FAR060NNA');
      expect(todas[0].ativa).toBe(true);
      expect(todas[1].ativa).toBe(false);

      const ativas = await listTurmas({ ativa: true }, { useMocks: false });
      expect(ativas).toHaveLength(1);
      expect(ativas[0].codigo).toBe('FAR060NNA');

      const busca = await listTurmas({ busca: 'Bromatologia' }, { useMocks: false });
      expect(busca).toHaveLength(1);
      expect(busca[0].codigo).toBe('FAR070INA');
    });

    it('createTurma chama POST /api/turmas com payload convertido e adapta resposta', async () => {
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

      const resultado = await createTurma(
        {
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
        },
        { useMocks: false },
      );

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

    it('createTurma propaga erro 400 da requisição real', async () => {
      post.mockRejectedValue(new Error('curso é obrigatório'));

      await expect(
        createTurma({ curso: '', codigo: 'XYZ', docente_id: 1 }, { useMocks: false }),
      ).rejects.toThrow('curso é obrigatório');
    });

    it('updateTurma chama PUT /api/turmas/:id com corpo de substituição completa', async () => {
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

      const resultado = await updateTurma(
        5,
        {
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
        },
        { useMocks: false },
      );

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

    it('updateTurma propaga erro 404 para turma inexistente', async () => {
      put.mockRejectedValue(new Error('Turma não encontrada'));

      await expect(
        updateTurma(999, { docente_id: 2, curso: 'X', codigo: 'Y' }, { useMocks: false }),
      ).rejects.toThrow('Turma não encontrada');
    });

    it('deactivateTurma chama DELETE /api/turmas/:id', async () => {
      del.mockResolvedValue({ message: 'Turma removida com sucesso' });

      const res = await deactivateTurma(7, { useMocks: false });
      expect(del).toHaveBeenCalledWith(`${TURMAS_ENDPOINT}/7`);
      expect(res.message).toBe('Turma removida com sucesso');
    });

    it('deactivateTurma propaga erro 404 se turma não for encontrada', async () => {
      del.mockRejectedValue(new Error('Turma não encontrada'));

      await expect(deactivateTurma(999, { useMocks: false })).rejects.toThrow(
        'Turma não encontrada',
      );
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

      const res = await reativarTurma(
        7,
        {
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
        },
        { useMocks: false },
      );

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
  });
});
