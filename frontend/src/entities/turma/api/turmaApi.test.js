import { clearSession, saveSession } from '@/shared/lib';
import {
  DIAS_SEMANA,
  MOCK_TURMAS,
  MODALIDADES,
  TURNOS,
  adaptarTurma,
  createTurma,
  deactivateTurma,
  getMinhasTurmas,
  getTurma,
  listTurmas,
  resetMockTurmas,
  updateTurma,
} from '../index.js';

jest.mock('@/shared/config/env.js', () => ({
  env: { useMocks: true, dev: true },
}));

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

describe('API mockada de turmas (turmaApi.js)', () => {
  beforeEach(() => {
    resetMockTurmas();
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
      expect(qtds).toContain(30); // Saúde sem fracionamento
      expect(qtds).toContain(35); // Limite da lotação padrão
      expect(qtds).toContain(36); // Primeiro fracionamento
      expect(qtds).toContain(45); // Caso TI
      expect(qtds).toContain(70); // 2 grupos de 35
      expect(qtds).toContain(71); // 3 grupos (35 + 35 + 1)

      const inativa = MOCK_TURMAS.find((t) => t.ativa === false);
      expect(inativa).toBeDefined();

      const outroDocente = MOCK_TURMAS.find((t) => t.docente_id !== 2);
      expect(outroDocente).toBeDefined();
    });
  });

  describe('getMinhasTurmas', () => {
    afterEach(() => {
      clearSession();
    });

    it('retorna apenas turmas ativas do docente logado obtido da sessão', async () => {
      saveSession({ token: 'mock-token', user: { id: 2, nome: 'Docente', perfil: 'DOCENTE' } });
      const minhas = await getMinhasTurmas();

      expect(minhas.length).toBeGreaterThan(0);
      expect(minhas.every((t) => t.docente_id === 2 && t.ativa === true)).toBe(true);

      // Não deve incluir turmas inativas do docente
      expect(minhas.some((t) => t.codigo === 'FAR070INA')).toBe(false);

      // Não deve incluir turmas de outro docente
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

  describe('listTurmas', () => {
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

  describe('getTurma', () => {
    it('retorna uma turma existente pelo ID', async () => {
      const turma = await getTurma(1);
      expect(turma.id).toBe(1);
      expect(turma.codigo).toBe('FAR060NNA');
    });

    it('aceita ID passado como string numérica "1"', async () => {
      const turma = await getTurma('1');
      expect(turma.id).toBe(1);
      expect(turma.codigo).toBe('FAR060NNA');
    });

    it('rejeita com 400 para ID inválido (objeto, texto não numérico, zero, negativo ou nulo)', async () => {
      await expect(getTurma({ id: 1 })).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(getTurma('abc')).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(getTurma(0)).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(getTurma(-1)).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(getTurma(null)).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
    });

    it('rejeita com 404 para ID inexistente', async () => {
      await expect(getTurma(999)).rejects.toMatchObject({
        status: 404,
        message: 'Turma não encontrada',
      });
    });
  });

  describe('createTurma (validações)', () => {
    const dadosValidos = {
      curso: 'Odontologia',
      disciplina: 'Dentística Restauradora',
      periodo: '5º',
      codigo: 'ODO050NNA',
      qtd_alunos: 30,
      lider: 'Marina Rios',
      turno: 'NOITE',
      modalidade: 'PRESENCIAL',
      horario_inicio: '18:30',
      horario_fim: '20:10',
      dias_semana: ['SEG', 'QUA'],
      docente_id: 2,
    };

    it('cadastra nova turma com sucesso atribuindo ID sequencial e ativa: true', async () => {
      const nova = await createTurma(dadosValidos);
      expect(nova.id).toBeGreaterThan(0);
      expect(nova.codigo).toBe('ODO050NNA');
      expect(nova.ativa).toBe(true);

      const busca = await getTurma(nova.id);
      expect(busca.codigo).toBe('ODO050NNA');
    });

    it('rejeita cadastro com campos obrigatórios ausentes', async () => {
      const semCurso = { ...dadosValidos, curso: '' };
      await expect(createTurma(semCurso)).rejects.toMatchObject({
        status: 400,
      });
    });

    it('rejeita cadastro sem docente_id válido', async () => {
      const semDocente = { ...dadosValidos, docente_id: null };
      await expect(createTurma(semDocente)).rejects.toMatchObject({
        status: 400,
        message: 'Docente responsável é obrigatório e deve ser válido',
      });
    });

    it('rejeita cadastro com qtd_alunos menor ou igual a zero', async () => {
      const qtdZero = { ...dadosValidos, qtd_alunos: 0 };
      await expect(createTurma(qtdZero)).rejects.toMatchObject({
        status: 400,
        message: 'A quantidade de alunos deve ser um inteiro maior que zero',
      });
    });

    it('rejeita turno inválido com status 400', async () => {
      const turnoInvalido = { ...dadosValidos, turno: 'MADRUGADA' };
      await expect(createTurma(turnoInvalido)).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/Turno inválido/i),
      });
    });

    it('rejeita modalidade inválida com status 400', async () => {
      const modalidadeInvalida = { ...dadosValidos, modalidade: 'XPTO' };
      await expect(createTurma(modalidadeInvalida)).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/Modalidade inválida/i),
      });
    });

    it('rejeita dia da semana inválido com status 400', async () => {
      const diaInvalido = { ...dadosValidos, dias_semana: ['DOM'] };
      await expect(createTurma(diaInvalido)).rejects.toMatchObject({
        status: 400,
        message: expect.stringMatching(/Dia da semana inválido: DOM/i),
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

      const horarioIgual = {
        ...dadosValidos,
        horario_inicio: '19:00',
        horario_fim: '19:00',
      };
      await expect(createTurma(horarioIgual)).rejects.toMatchObject({
        status: 400,
      });
    });

    it('rejeita cadastro com código duplicado (409)', async () => {
      const codigoExistente = { ...dadosValidos, codigo: 'FAR060NNA' };
      await expect(createTurma(codigoExistente)).rejects.toMatchObject({
        status: 409,
      });
    });
  });

  describe('updateTurma (validações e normalização)', () => {
    it('atualiza uma turma existente com sucesso', async () => {
      const atualizada = await updateTurma(1, { qtd_alunos: 34, lider: 'Novo Líder' });
      expect(atualizada.id).toBe(1);
      expect(atualizada.qtd_alunos).toBe(34);
      expect(atualizada.lider).toBe('Novo Líder');
    });

    it('normaliza com trim campos de texto com espaços extras', async () => {
      const atualizada = await updateTurma(1, {
        curso: '   Farmácia Bioquímica   ',
        disciplina: '   Farmacotécnica Avançada   ',
        periodo: '   7º   ',
        lider: '   João Silva   ',
        horario_inicio: '   18:40   ',
        horario_fim: '   20:20   ',
      });

      expect(atualizada.curso).toBe('Farmácia Bioquímica');
      expect(atualizada.disciplina).toBe('Farmacotécnica Avançada');
      expect(atualizada.periodo).toBe('7º');
      expect(atualizada.lider).toBe('João Silva');
      expect(atualizada.horario_inicio).toBe('18:40');
      expect(atualizada.horario_fim).toBe('20:20');
    });

    it('permite manter o mesmo código da própria turma na atualização', async () => {
      const atualizada = await updateTurma(1, { codigo: 'FAR060NNA', qtd_alunos: 32 });
      expect(atualizada.codigo).toBe('FAR060NNA');
      expect(atualizada.qtd_alunos).toBe(32);
    });

    it('rejeita atualização para código já usado por outra turma (409)', async () => {
      // Tentar alterar a turma 1 com o código da turma 2 ('ENF030TNA')
      await expect(updateTurma(1, { codigo: 'ENF030TNA' })).rejects.toMatchObject({
        status: 409,
      });
    });

    it('rejeita atualização se horario_fim for menor ou igual a horario_inicio', async () => {
      await expect(
        updateTurma(1, { horario_inicio: '20:00', horario_fim: '19:00' }),
      ).rejects.toMatchObject({
        status: 400,
      });
    });

    it('rejeita atualização para ID inválido com 400', async () => {
      await expect(updateTurma({ id: 1 }, { qtd_alunos: 25 })).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(updateTurma('invalido', { qtd_alunos: 25 })).rejects.toMatchObject({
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

  describe('deactivateTurma', () => {
    it('marca a turma como inativa (ativa = false)', async () => {
      const desativada = await deactivateTurma(1);
      expect(desativada.id).toBe(1);
      expect(desativada.ativa).toBe(false);

      // Não aparece mais em getMinhasTurmas
      const minhas = await getMinhasTurmas(2);
      expect(minhas.some((t) => t.id === 1)).toBe(false);
    });

    it('aceita id como string numérica "1"', async () => {
      const desativada = await deactivateTurma('1');
      expect(desativada.id).toBe(1);
      expect(desativada.ativa).toBe(false);
    });

    it('rejeita desativação com 400 para ID inválido', async () => {
      await expect(deactivateTurma({ id: 1 })).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
      await expect(deactivateTurma('abc')).rejects.toMatchObject({
        status: 400,
        message: 'ID da turma inválido',
      });
    });

    it('rejeita desativação com 404 para ID inexistente', async () => {
      await expect(deactivateTurma(999)).rejects.toMatchObject({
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

  describe('adaptarTurma e Modo Real (useMocks: false)', () => {
    it('adapta turma com horario e dias_semana string vindos do banco', () => {
      const raw = {
        id: 10,
        turma: 'CC040NNA',
        curso: 'Ciência da Computação',
        disciplina: 'Engenharia de Software',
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

    it('getMinhasTurmas busca em /api/turmas/minhas quando useMocks: false', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: 1,
              turma: 'BIO020MNA',
              curso: 'Biomedicina',
              disciplina: 'Bioquímica',
              horario: '08:00-09:40',
              dias_semana: 'TER',
              ativo: 1,
            },
          ],
        }),
      });

      const turmas = await getMinhasTurmas(2, { useMocks: false });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/turmas/minhas'),
        expect.any(Object),
      );
      expect(turmas).toHaveLength(1);
      expect(turmas[0].codigo).toBe('BIO020MNA');
      expect(turmas[0].horario_inicio).toBe('08:00');
      expect(turmas[0].dias_semana).toEqual(['TER']);
    });
  });
});
