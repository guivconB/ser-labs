import { horariosDoDia, opcoesDoGrupo, sugerirSequencia } from './horarios.js';

const AREA_SAUDE = {
  codigo: 'SAUDE',
  duracao_bloco_min: 50,
  buffer_min: 5,
};

const AREA_TI = {
  codigo: 'TI',
  duracao_bloco_min: null,
  buffer_min: 5,
};

describe('horarios.js (Regras de horários, turnos e sequenciamento)', () => {
  describe('horariosDoDia', () => {
    it('em Saúde: gera blocos de 50 min colados a partir do início de cada turno e descarta sobra < 50 min', () => {
      const manha = horariosDoDia(AREA_SAUDE, 'MANHA');
      expect(manha.inicio).toEqual(['07:30', '08:20', '09:10', '10:00', '10:50', '11:40']);
      expect(manha.fim).toEqual(['08:20', '09:10', '10:00', '10:50', '11:40', '12:30']);

      const tarde = horariosDoDia(AREA_SAUDE, 'TARDE');
      expect(tarde.inicio).toEqual(['13:00', '13:50', '14:40', '15:30', '16:20']);
      expect(tarde.fim).toEqual(['13:50', '14:40', '15:30', '16:20', '17:10']);

      const noite = horariosDoDia(AREA_SAUDE, 'NOITE');
      expect(noite.inicio).toEqual(['18:30', '19:20', '20:10', '21:00']);
      expect(noite.fim).toEqual(['19:20', '20:10', '21:00', '21:50']);
    });

    it('em TI: gera horários com passo de 5 min dentro do turno', () => {
      const tarde = horariosDoDia(AREA_TI, 'TARDE');
      expect(tarde.inicio[0]).toBe('13:00');
      expect(tarde.inicio[1]).toBe('13:05');
      expect(tarde.fim[0]).toBe('13:05');
      expect(tarde.fim.at(-1)).toBe('17:20');
    });
  });

  describe('sugerirSequencia', () => {
    it('mantém a mesma duração e adiciona 5 min de buffer para grupos com manual !== true', () => {
      const gruposIniciais = [
        { grupo: 1, qtd_alunos: 35, hora_inicio: '13:00', hora_fim: '14:40', manual: true },
        { grupo: 2, qtd_alunos: 35, hora_inicio: null, hora_fim: null, manual: false },
      ];

      const resultado = sugerirSequencia(gruposIniciais, AREA_SAUDE, 'TARDE', []);

      expect(resultado[0]).toEqual(gruposIniciais[0]);
      expect(resultado[1]).toEqual({
        grupo: 2,
        qtd_alunos: 35,
        hora_inicio: '14:45', // 14:40 + 5 min buffer
        hora_fim: '16:25', // 14:45 + 100 min de duração
        manual: false,
      });
    });

    it('não sobrescreve grupos alterados à mão (manual: true)', () => {
      const grupos = [
        { grupo: 1, qtd_alunos: 35, hora_inicio: '13:00', hora_fim: '14:40', manual: true },
        { grupo: 2, qtd_alunos: 35, hora_inicio: '15:00', hora_fim: '16:40', manual: true },
      ];

      const resultado = sugerirSequencia(grupos, AREA_SAUDE, 'TARDE', []);
      expect(resultado[1].hora_inicio).toBe('15:00');
      expect(resultado[1].manual).toBe(true);
    });
  });

  describe('opcoesDoGrupo', () => {
    it('remove horários que conflitam com reservas ocupadas considerando o buffer', () => {
      const ocupados = [{ hora_inicio: '14:00', hora_fim: '15:40' }];
      const opcoes = opcoesDoGrupo(AREA_SAUDE, ocupados, [], null, 'TARDE');

      // 13:50 entraria em conflito com 14:00 por causa do buffer de 5 min (13:50 + 50 = 14:40 > 14:00)
      expect(opcoes.inicio).toContain('13:00'); // 13:00 - 13:50: termina 13:50 <= 14:00 - 5 min (13:55) -> Válido!
      expect(opcoes.inicio).not.toContain('14:40'); // dentro de 14:00-15:40
      expect(opcoes.finsPorInicio['13:00']).toEqual(['13:50']);
    });

    it('mantém opções válidas para grupo sugerido com buffer de 5 min (ex.: 14:45 após 14:40) nos turnos Manhã, Tarde e Noite', () => {
      const grupo1 = {
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: '13:00',
        hora_fim: '14:40',
        manual: true,
      };
      const grupo2 = {
        grupo: 2,
        qtd_alunos: 35,
        hora_inicio: '14:45',
        hora_fim: '16:25',
        manual: false,
      };

      const opcoesTarde = opcoesDoGrupo(AREA_SAUDE, [], [grupo1, grupo2], grupo2, 'TARDE');
      expect(opcoesTarde.inicio).toContain('14:45');
      expect(opcoesTarde.finsPorInicio['14:45']).toEqual(['15:35', '16:25', '17:15']);

      const g1Manha = {
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: '07:30',
        hora_fim: '09:10',
        manual: true,
      };
      const g2Manha = {
        grupo: 2,
        qtd_alunos: 35,
        hora_inicio: '09:15',
        hora_fim: '10:55',
        manual: false,
      };
      const opcoesManha = opcoesDoGrupo(AREA_SAUDE, [], [g1Manha, g2Manha], g2Manha, 'MANHA');
      expect(opcoesManha.finsPorInicio['09:15']).toEqual(['10:05', '10:55', '11:45', '12:35']);

      const g1Noite = {
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: '18:30',
        hora_fim: '20:10',
        manual: true,
      };
      const g2Noite = {
        grupo: 2,
        qtd_alunos: 35,
        hora_inicio: '20:15',
        hora_fim: '21:55',
        manual: false,
      };
      const opcoesNoite = opcoesDoGrupo(AREA_SAUDE, [], [g1Noite, g2Noite], g2Noite, 'NOITE');
      expect(opcoesNoite.finsPorInicio['20:15']).toEqual(['21:05', '21:55']);
    });
  });
});
