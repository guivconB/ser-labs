import { diaPermitido, fracionar, gerarBlocos, temConflito, validarReserva } from './regras.js';

const AREA_SAUDE = {
  id: 1,
  codigo: 'SAUDE',
  nome: 'Saúde',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};

const AREA_TI = {
  id: 2,
  codigo: 'TI',
  nome: 'Tecnologia da Informação',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: null,
  lotacao_padrao: null,
  duracao_bloco_min: null,
  buffer_min: 5,
  max_datas_por_reserva: 10,
};

describe('Regras puras de agendamento (regras.js)', () => {
  describe('diaPermitido', () => {
    const agoraPadrao = new Date(2026, 9, 1, 10, 0, 0); // 2026-10-01 10:00 (local)

    it('bloqueia data no passado', () => {
      const resultado = diaPermitido('2026-09-30', AREA_SAUDE, agoraPadrao);
      expect(resultado.permitido).toBe(false);
      expect(resultado.motivo).toMatch(/passad/i);
    });

    it('72 h exatas é permitido; 71h59 é bloqueado por antecedência mínima', () => {
      // 72 h exatas a partir de 2026-10-01 10:00 é 2026-10-04 10:00
      const exatas72h = diaPermitido('2026-10-04 10:00', AREA_SAUDE, agoraPadrao);
      expect(exatas72h.permitido).toBe(true);

      // 71h59min a partir de 2026-10-01 10:00 é 2026-10-04 09:59
      const menosDe72h = diaPermitido('2026-10-04 09:59', AREA_SAUDE, agoraPadrao);
      expect(menosDe72h.permitido).toBe(false);
      expect(menosDe72h.motivo).toMatch(/72 horas/i);
    });

    it('no calendário (sem hora), bloqueia dias que terminam antes de 72 h e libera o dia que alcança 72 h', () => {
      // 2026-10-03 termina às 23:59:59 (~62 h de antecedência) -> bloqueado
      const d3 = diaPermitido('2026-10-03', AREA_SAUDE, agoraPadrao);
      expect(d3.permitido).toBe(false);

      // 2026-10-04 tem horários a partir das 10:00 que cumprem 72 h -> permitido
      const d4 = diaPermitido('2026-10-04', AREA_SAUDE, agoraPadrao);
      expect(d4.permitido).toBe(true);
    });

    it('Saúde: permite o 15º dia e bloqueia o 16º dia de antecedência máxima', () => {
      // 15 dias a partir de 2026-10-01 é 2026-10-16
      const dia15 = diaPermitido('2026-10-16', AREA_SAUDE, agoraPadrao);
      expect(dia15.permitido).toBe(true);

      // 16 dias a partir de 2026-10-01 é 2026-10-17
      const dia16 = diaPermitido('2026-10-17', AREA_SAUDE, agoraPadrao);
      expect(dia16.permitido).toBe(false);
      expect(dia16.motivo).toMatch(/15 dias/i);
    });

    it('TI: antecedência máxima NULL significa sem limite (Q-W9)', () => {
      // 16º dia em TI
      const dia16TI = diaPermitido('2026-10-17', AREA_TI, agoraPadrao);
      expect(dia16TI.permitido).toBe(true);

      // 60 dias à frente em TI
      const dia60TI = diaPermitido('2026-11-30', AREA_TI, agoraPadrao);
      expect(dia60TI.permitido).toBe(true);
    });

    it('funciona corretamente na virada de mês', () => {
      // agora: 2026-10-29 10:00
      const agoraViradaMes = new Date(2026, 9, 29, 10, 0, 0);

      // 72 h exatas: 2026-11-01 10:00 (virou para novembro)
      const exatas72h = diaPermitido('2026-11-01 10:00', AREA_SAUDE, agoraViradaMes);
      expect(exatas72h.permitido).toBe(true);

      // 15º dia: 2026-11-13
      const dia15 = diaPermitido('2026-11-13', AREA_SAUDE, agoraViradaMes);
      expect(dia15.permitido).toBe(true);

      // 16º dia: 2026-11-14
      const dia16 = diaPermitido('2026-11-14', AREA_SAUDE, agoraViradaMes);
      expect(dia16.permitido).toBe(false);
    });

    it('funciona corretamente na virada de ano', () => {
      // agora: 2026-12-29 14:00
      const agoraViradaAno = new Date(2026, 11, 29, 14, 0, 0);

      // 72 h exatas: 2027-01-01 14:00 (virou para 2027)
      const exatas72h = diaPermitido('2027-01-01 14:00', AREA_SAUDE, agoraViradaAno);
      expect(exatas72h.permitido).toBe(true);

      // 71h59: 2027-01-01 13:59
      const menos72h = diaPermitido('2027-01-01 13:59', AREA_SAUDE, agoraViradaAno);
      expect(menos72h.permitido).toBe(false);

      // 15º dia: 2027-01-13
      const dia15 = diaPermitido('2027-01-13', AREA_SAUDE, agoraViradaAno);
      expect(dia15.permitido).toBe(true);

      // 16º dia: 2027-01-14
      const dia16 = diaPermitido('2027-01-14', AREA_SAUDE, agoraViradaAno);
      expect(dia16.permitido).toBe(false);
    });

    it('não sofre deslocamento de fuso com datas locais', () => {
      // Em horários próximos da meia-noite (ex.: 23:30 local), a data não pode pular de dia
      const agoraNoite = new Date(2026, 9, 1, 23, 30, 0);
      const dia = diaPermitido('2026-10-01', AREA_SAUDE, agoraNoite);
      // É hoje, não passado
      expect(dia.motivo).not.toMatch(/passad/i);
    });
  });

  describe('gerarBlocos', () => {
    it('Saúde: gera blocos de 50 min com 5 min de buffer entre eles', () => {
      const blocos = gerarBlocos('18:30', '20:15', AREA_SAUDE);

      expect(blocos).toEqual([
        { inicio: '18:30', fim: '19:20', hora_inicio: '18:30', hora_fim: '19:20' },
        { inicio: '19:25', fim: '20:15', hora_inicio: '19:25', hora_fim: '20:15' },
      ]);
    });

    it('Saúde: gera apenas 1 bloco quando o intervalo é de exatamente 50 min', () => {
      const blocos = gerarBlocos('18:30', '19:20', AREA_SAUDE);

      expect(blocos).toEqual([
        { inicio: '18:30', fim: '19:20', hora_inicio: '18:30', hora_fim: '19:20' },
      ]);
    });

    it('Saúde: retorna vazio se o intervalo for menor que 50 min', () => {
      const blocos = gerarBlocos('18:30', '19:15', AREA_SAUDE);
      expect(blocos).toEqual([]);
    });

    it('TI: sem bloco fixo (NULL), gera um bloco único contínuo com início e fim originais', () => {
      const blocos = gerarBlocos('18:30', '21:00', AREA_TI);

      expect(blocos).toEqual([
        { inicio: '18:30', fim: '21:00', hora_inicio: '18:30', hora_fim: '21:00' },
      ]);
    });
  });

  describe('temConflito', () => {
    const ocupados = [
      { inicio: '18:30', fim: '19:20' }, // bloco ocupado
    ];
    const bufferMin = 5;

    it('permite horário encostado exatamente no buffer após o bloco ocupado', () => {
      // 19:20 + 5 min buffer = 19:25 -> PERMITIDO
      expect(temConflito({ inicio: '19:25', fim: '20:15' }, ocupados, bufferMin)).toBe(false);
    });

    it('detecta conflito quando horário invade o buffer após o bloco ocupado', () => {
      // 19:24 é menos de 5 min após 19:20 -> CONFLITO
      expect(temConflito({ inicio: '19:24', fim: '20:14' }, ocupados, bufferMin)).toBe(true);
    });

    it('permite horário encostado exatamente no buffer antes do bloco ocupado', () => {
      // 18:30 - 5 min buffer = 18:25 término -> PERMITIDO
      expect(temConflito({ inicio: '17:35', fim: '18:25' }, ocupados, bufferMin)).toBe(false);
    });

    it('detecta conflito quando horário invade o buffer antes do bloco ocupado', () => {
      // 18:26 término é menos de 5 min antes de 18:30 -> CONFLITO
      expect(temConflito({ inicio: '17:36', fim: '18:26' }, ocupados, bufferMin)).toBe(true);
    });

    it('detecta conflito com sobreposição direta de horário', () => {
      expect(temConflito({ inicio: '18:40', fim: '19:10' }, ocupados, bufferMin)).toBe(true);
    });

    it('não considera conflito se as datas forem diferentes', () => {
      const ocupadosComData = [{ data: '2026-10-05', inicio: '18:30', fim: '19:20' }];
      const propostoOutroDia = { data: '2026-10-06', inicio: '18:30', fim: '19:20' };

      expect(temConflito(propostoOutroDia, ocupadosComData, bufferMin)).toBe(false);
    });
  });

  describe('fracionar', () => {
    it('35 alunos com lotação 35: gera 1 grupo de 35', () => {
      const grupos = fracionar(35, 35);
      expect(grupos).toEqual([{ grupo: 1, qtd_alunos: 35 }]);
    });

    it('36 alunos com lotação 35: gera 2 grupos (35 e 1)', () => {
      const grupos = fracionar(36, 35);
      expect(grupos).toEqual([
        { grupo: 1, qtd_alunos: 35 },
        { grupo: 2, qtd_alunos: 1 },
      ]);
    });

    it('70 alunos com lotação 35: gera 2 grupos de 35', () => {
      const grupos = fracionar(70, 35);
      expect(grupos).toEqual([
        { grupo: 1, qtd_alunos: 35 },
        { grupo: 2, qtd_alunos: 35 },
      ]);
    });

    it('71 alunos com lotação 35: gera 3 grupos (35, 35 e 1, conforme backend Math.ceil(71/35) = 3)', () => {
      const grupos = fracionar(71, 35);
      expect(grupos).toEqual([
        { grupo: 1, qtd_alunos: 35 },
        { grupo: 2, qtd_alunos: 35 },
        { grupo: 3, qtd_alunos: 1 },
      ]);
    });

    it('lotação NULL (ex.: TI): não fraciona e mantém grupo único com o total de alunos', () => {
      const grupos = fracionar(71, null);
      expect(grupos).toEqual([{ grupo: 1, qtd_alunos: 71 }]);
    });

    it('aceita o objeto área como parâmetro de lotação', () => {
      expect(fracionar(70, AREA_SAUDE)).toHaveLength(2);
      expect(fracionar(70, AREA_TI)).toHaveLength(1);
    });
  });

  describe('validarReserva', () => {
    const agoraPadrao = new Date(2026, 9, 1, 10, 0, 0);

    const rascunhoValidoSaude = {
      curso: 'Farmácia',
      disciplina: 'Farmacotécnica',
      qtd_alunos: 30,
      pap: { codigo: 'PAP-1234', descricao: 'Aula de soluções líquidas' },
      blocos: [{ data: '2026-10-05', hora_inicio: '18:30', hora_fim: '20:10' }],
    };

    it('reserva válida em Saúde não retorna erros', () => {
      const erros = validarReserva(rascunhoValidoSaude, AREA_SAUDE, agoraPadrao);
      expect(erros).toHaveLength(0);
      expect(erros.valido).toBe(true);
    });

    it('exige PAP em laboratórios de Saúde', () => {
      const semPap = { ...rascunhoValidoSaude, pap: null };
      const erros = validarReserva(semPap, AREA_SAUDE, agoraPadrao);

      expect(erros).toContain('Informe o codigo do PAP');
      expect(erros.valido).toBe(false);
    });

    it('não exige PAP em laboratórios de TI', () => {
      const rascunhoTI = {
        curso: 'Ciências da Computação',
        disciplina: null,
        qtd_alunos: 40,
        pap: null,
        blocos: [{ data: '2026-10-05', hora_inicio: '18:30', hora_fim: '20:10' }],
      };

      const erros = validarReserva(rascunhoTI, AREA_TI, agoraPadrao);
      expect(erros).toHaveLength(0);
      expect(erros.valido).toBe(true);
    });

    it('exige curso para todas as áreas conforme backend', () => {
      const semCurso = { ...rascunhoValidoSaude, curso: '' };
      const erros = validarReserva(semCurso, AREA_SAUDE, agoraPadrao);
      expect(erros).toContain('curso é obrigatório para todas as áreas');
    });

    it('exige disciplina para laboratórios de Saúde', () => {
      const semDisciplina = { ...rascunhoValidoSaude, disciplina: '' };
      const erros = validarReserva(semDisciplina, AREA_SAUDE, agoraPadrao);
      expect(erros).toContain('disciplina é obrigatória para laboratórios de Saúde');
    });

    it('valida antecedência mínima: 72 h exatas aceita; 71h59 rejeita', () => {
      const rascunho72h = {
        ...rascunhoValidoSaude,
        blocos: [{ data: '2026-10-04', hora_inicio: '10:00', hora_fim: '11:40' }],
      };
      expect(validarReserva(rascunho72h, AREA_SAUDE, agoraPadrao)).toHaveLength(0);

      const rascunho71h59 = {
        ...rascunhoValidoSaude,
        blocos: [{ data: '2026-10-04', hora_inicio: '09:59', hora_fim: '11:40' }],
      };
      const erros = validarReserva(rascunho71h59, AREA_SAUDE, agoraPadrao);
      expect(erros[0]).toMatch(/72 horas/i);
    });

    it('valida antecedência máxima em Saúde: 15º dia aceita; 16º dia rejeita', () => {
      const dia15 = {
        ...rascunhoValidoSaude,
        blocos: [{ data: '2026-10-16', hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      expect(validarReserva(dia15, AREA_SAUDE, agoraPadrao)).toHaveLength(0);

      const dia16 = {
        ...rascunhoValidoSaude,
        blocos: [{ data: '2026-10-17', hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      const erros = validarReserva(dia16, AREA_SAUDE, agoraPadrao);
      expect(erros[0]).toMatch(/15 dias/i);
    });

    it('em TI aceita reservas além de 15 dias (sem limite)', () => {
      const rascunhoLongoTI = {
        curso: 'Engenharia de Software',
        qtd_alunos: 30,
        blocos: [{ data: '2026-11-20', hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      expect(validarReserva(rascunhoLongoTI, AREA_TI, agoraPadrao)).toHaveLength(0);
    });

    it('trava de bloqueio em massa: rejeita reserva com mais de 10 datas distintas', () => {
      const onzeDatas = Array.from({ length: 11 }, (_, i) => ({
        data: `2026-10-${String(5 + i).padStart(2, '0')}`,
        hora_inicio: '18:30',
        hora_fim: '20:10',
      }));

      const rascunhoMassa = {
        ...rascunhoValidoSaude,
        blocos: onzeDatas,
      };

      const erros = validarReserva(rascunhoMassa, AREA_TI, agoraPadrao);
      expect(erros).toContain('Uma reserva pode conter no máximo 10 datas distintas');
    });

    it('detecta sobreposição de horários dentro da própria reserva', () => {
      const rascunhoSobreposto = {
        ...rascunhoValidoSaude,
        blocos: [
          { data: '2026-10-05', hora_inicio: '18:30', hora_fim: '20:00' },
          { data: '2026-10-05', hora_inicio: '19:30', hora_fim: '21:00' },
        ],
      };

      const erros = validarReserva(rascunhoSobreposto, AREA_SAUDE, agoraPadrao);
      expect(erros).toContain('Os horários informados na reserva não podem se sobrepor');
    });
  });
});
