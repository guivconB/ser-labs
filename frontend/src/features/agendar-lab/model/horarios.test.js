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
    });
  });
});
