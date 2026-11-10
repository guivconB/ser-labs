import {
  calcularDataLimite,
  diaPermitido,
  fracionar,
  gerarBlocos,
  normalizeAgora,
  parseDateParts,
  temConflito,
  validarReserva,
} from './regras.js';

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
  antecedencia_max_dias: 15,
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

    it('no calendário (sem hora), usa o término do último turno (22:00 por padrão) para validar antecedência mínima', () => {
      // 2026-10-03 termina às 22:00 (~60 h de antecedência) -> bloqueado
      const d3 = diaPermitido('2026-10-03', AREA_SAUDE, agoraPadrao);
      expect(d3.permitido).toBe(false);

      // 2026-10-04 tem turno até 22:00 (84 h de antecedência) -> permitido
      const d4 = diaPermitido('2026-10-04', AREA_SAUDE, agoraPadrao);
      expect(d4.permitido).toBe(true);

      // Se agora for às 22:01 de 2026-10-01, 72 h é 2026-10-04 22:01; o último turno (22:00) não alcança -> bloqueia o dia 4
      const agoraTarde = new Date(2026, 9, 1, 22, 1, 0);
      const d4Bloqueado = diaPermitido('2026-10-04', AREA_SAUDE, agoraTarde);
      expect(d4Bloqueado.permitido).toBe(false);

      // Permite passar ultimoHorario customizado
      const d4ComHorarioCustom = diaPermitido('2026-10-04', AREA_SAUDE, agoraTarde, '23:00');
      expect(d4ComHorarioCustom.permitido).toBe(true);
    });

    it('Saúde: no calendário (sem hora), o dia só é liberado se 21:10 (22:00 - bloco de 50 min) >= agora + 72 h', () => {
      // Segunda 10:00 -> 72 h = Quinta 10:00. Na quinta o último início possível é 21:10. Como 21:10 >= 10:00 -> quinta liberada
      const segunda10h = '2026-10-05 10:00';
      const quintaLiberada = diaPermitido('2026-10-08', AREA_SAUDE, segunda10h);
      expect(quintaLiberada.permitido).toBe(true);

      // Segunda 21:30 -> 72 h = Quinta 21:30. Como 21:10 < 21:30 -> quinta bloqueada
      const segunda21h30 = '2026-10-05 21:30';
      const quintaBloqueada = diaPermitido('2026-10-08', AREA_SAUDE, segunda21h30);
      expect(quintaBloqueada.permitido).toBe(false);
      expect(quintaBloqueada.motivo).toMatch(/72 horas/i);

      // TI (sem bloco): último horário é 22:00. Como 22:00 >= 21:30 -> quinta liberada
      const quintaTI = diaPermitido('2026-10-08', AREA_TI, segunda21h30);
      expect(quintaTI.permitido).toBe(true);
    });

    it('Saúde: permite o 15º dia e bloqueia o 16º dia de antecedência máxima', () => {
      // 15 dias a partir de 2026-10-01 é 2026-10-16
      const dia15 = diaPermitido('2026-10-16', AREA_SAUDE, agoraPadrao);
      expect(dia15.permitido).toBe(true);

      // 16 dias a partir de 2026-10-01 é 2026-10-17
      const dia16 = diaPermitido('2026-10-17', AREA_SAUDE, agoraPadrao);
      expect(dia16.permitido).toBe(false);
      expect(dia16.motivo).toMatch(/15 dias/i);
      expect(dia16.motivo).toContain('Saúde');
    });

    it('TI: também possui antecedência máxima de 15 dias (decisão da PO)', () => {
      // 15º dia em TI permitido
      const dia15TI = diaPermitido('2026-10-16', AREA_TI, agoraPadrao);
      expect(dia15TI.permitido).toBe(true);

      // 16º dia em TI bloqueado
      const dia16TI = diaPermitido('2026-10-17', AREA_TI, agoraPadrao);
      expect(dia16TI.permitido).toBe(false);
      expect(dia16TI.motivo).toMatch(/15 dias/i);
      expect(dia16TI.motivo).toContain('Tecnologia da Informação');
    });

    it('funciona corretamente na virada de mês', () => {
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

    it('imune a deslocamento por horário de verão (Daylight Saving Time)', () => {
      // No hemisfério norte (ex.: America/New_York), em 2026 o horário de verão encerra em 01/11/2026 (dia de 25 h).
      // Se agora = 25/10/2026, o 15º dia é 09/11/2026.
      const limite = calcularDataLimite('2026-10-25 10:00', 15);
      expect(limite).toBe('2026-11-09');

      const dia15DST = diaPermitido('2026-11-09', AREA_SAUDE, '2026-10-25 10:00');
      expect(dia15DST.permitido).toBe(true);

      const dia16DST = diaPermitido('2026-11-10', AREA_SAUDE, '2026-10-25 10:00');
      expect(dia16DST.permitido).toBe(false);
    });

    it('lança erro se agora for ausente ou inválido', () => {
      expect(() => diaPermitido('2026-10-05', AREA_SAUDE, null)).toThrow(/agora/i);
      expect(() => diaPermitido('2026-10-05', AREA_SAUDE, undefined)).toThrow(/agora/i);
      expect(() => diaPermitido('2026-10-05', AREA_SAUDE, new Date('invalido'))).toThrow(/agora/i);
      expect(() => diaPermitido('2026-10-05', AREA_SAUDE, 'texto-invalido')).toThrow(/agora/i);
    });

    it('normalizeAgora: rejeita objeto agora sem timestamp finito lançando erro', () => {
      expect(() =>
        normalizeAgora({ year: 2026, month: 11, day: 9, dateStr: '2026-11-09' }),
      ).toThrow(/agora/i);
      expect(() =>
        diaPermitido('2026-11-10T08:00', AREA_SAUDE, {
          year: 2026,
          month: 11,
          day: 9,
          dateStr: '2026-11-09',
        }),
      ).toThrow(/agora/i);
    });

    it('normalizeAgora: interpreta string ISO com indicador de fuso UTC "Z" convertendo para o horário local', () => {
      const isoString = '2026-11-10T23:30:00Z';
      const parsedDate = new Date(isoString);
      const resultado = normalizeAgora(isoString);

      expect(resultado.timestamp).toBe(parsedDate.getTime());
      expect(resultado.year).toBe(parsedDate.getFullYear());
      expect(resultado.month).toBe(parsedDate.getMonth() + 1);
      expect(resultado.day).toBe(parsedDate.getDate());
      expect(resultado.hour).toBe(parsedDate.getHours());
      expect(resultado.minute).toBe(parsedDate.getMinutes());
      const pad2 = (n) => String(n).padStart(2, '0');
      expect(resultado.timeStr).toBe(
        `${pad2(parsedDate.getHours())}:${pad2(parsedDate.getMinutes())}`,
      );
    });
  });

  describe('parseDateParts', () => {
    it('retorna null para dias inválidos em meses com menos de 31 dias (ex: 31 de fevereiro, abril e novembro)', () => {
      expect(parseDateParts('2026-02-31')).toBeNull();
      expect(parseDateParts('2026-04-31')).toBeNull();
      expect(parseDateParts('2026-11-31')).toBeNull();
    });

    it('retorna os componentes numéricos para datas válidas', () => {
      expect(parseDateParts('2026-10-15')).toEqual({ year: 2026, month: 10, day: 15 });
    });
  });

  describe('gerarBlocos', () => {
    it('Saúde: blocos do mesmo grupo são colados, sem buffer entre eles (18:30–20:10)', () => {
      const blocos = gerarBlocos('18:30', '20:10', AREA_SAUDE);

      expect(blocos).toEqual([
        { inicio: '18:30', fim: '19:20', hora_inicio: '18:30', hora_fim: '19:20' },
        { inicio: '19:20', fim: '20:10', hora_inicio: '19:20', hora_fim: '20:10' },
      ]);
    });

    it('Saúde: 13:00–15:30 gera 3 blocos colados', () => {
      const blocos = gerarBlocos('13:00', '15:30', AREA_SAUDE);

      expect(blocos).toEqual([
        { inicio: '13:00', fim: '13:50', hora_inicio: '13:00', hora_fim: '13:50' },
        { inicio: '13:50', fim: '14:40', hora_inicio: '13:50', hora_fim: '14:40' },
        { inicio: '14:40', fim: '15:30', hora_inicio: '14:40', hora_fim: '15:30' },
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
    const ocupados = [{ inicio: '18:30', fim: '19:20' }];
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

    it('71 alunos com lotação 35: gera 3 grupos (35, 35 e 1)', () => {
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

  describe('validarReserva (decisões da PO)', () => {
    const agoraPadrao = new Date(2026, 9, 1, 10, 0, 0);

    const arquivoPapValido = {
      name: 'plano-de-aula.pdf',
      type: 'application/pdf',
      size: 2 * 1024 * 1024, // 2 MB
    };

    const rascunhoValidoSaude = {
      turma_id: 1,
      laboratorio_id: 2,
      data: '2026-10-05',
      grupos: [
        {
          grupo: 1,
          qtd_alunos: 30,
          hora_inicio: '18:30',
          hora_fim: '20:10', // 100 min = 2 blocos de 50 min
        },
      ],
      pap: {
        arquivo: arquivoPapValido,
      },
      observacao: 'Aula prática de anatomia',
    };

    it('reserva válida em Saúde não retorna erros e retorna { valido: true, erros: [] }', () => {
      const { valido, erros } = validarReserva(rascunhoValidoSaude, AREA_SAUDE, agoraPadrao);
      expect(valido).toBe(true);
      expect(erros).toHaveLength(0);
    });

    it('não exige quantidade de alunos digitada (vem da turma)', () => {
      const semQtd = {
        ...rascunhoValidoSaude,
        grupos: [{ grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      delete semQtd.qtd_alunos;

      const { valido, erros } = validarReserva(semQtd, AREA_SAUDE, agoraPadrao);
      expect(valido).toBe(true);
      expect(erros).toHaveLength(0);
    });

    it('rejeita reserva sem turma ou sem laboratório com os campos identificados', () => {
      const semTurma = { ...rascunhoValidoSaude, turma_id: null };
      const resTurma = validarReserva(semTurma, AREA_SAUDE, agoraPadrao);
      expect(resTurma.valido).toBe(false);
      expect(resTurma.erros).toContainEqual(
        expect.objectContaining({ campo: 'turma', mensagem: expect.stringMatching(/turma/i) }),
      );

      const semLab = { ...rascunhoValidoSaude, laboratorio_id: null };
      const resLab = validarReserva(semLab, AREA_SAUDE, agoraPadrao);
      expect(resLab.valido).toBe(false);
      expect(resLab.erros).toContainEqual(
        expect.objectContaining({
          campo: 'laboratorio',
          mensagem: expect.stringMatching(/laborat/i),
        }),
      );
    });

    it('rejeita reserva com mais de uma data (apenas UMA data permitida por pedido)', () => {
      const duasDatas = {
        ...rascunhoValidoSaude,
        datas: ['2026-10-05', '2026-10-06'],
      };
      const res = validarReserva(duasDatas, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'data',
          mensagem: 'Apenas uma data é permitida por reserva',
        }),
      );
    });

    it('rejeita quando grupos tentam ser agendados em datas distintas', () => {
      const gruposDatasDiferentes = {
        ...rascunhoValidoSaude,
        grupos: [
          { grupo: 1, data: '2026-10-05', hora_inicio: '18:30', hora_fim: '19:20' },
          { grupo: 2, data: '2026-10-06', hora_inicio: '18:30', hora_fim: '19:20' },
        ],
      };
      const res = validarReserva(gruposDatasDiferentes, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'data',
          mensagem: 'Apenas uma data é permitida por reserva',
        }),
      );
    });

    it('Saúde: exige arquivo de PAP', () => {
      const semPap = { ...rascunhoValidoSaude, pap: null };
      const resSemPap = validarReserva(semPap, AREA_SAUDE, agoraPadrao);
      expect(resSemPap.valido).toBe(false);
      expect(resSemPap.erros).toContainEqual(
        expect.objectContaining({ campo: 'pap', mensagem: expect.stringMatching(/PAP/i) }),
      );

      const papSemArquivo = { ...rascunhoValidoSaude, pap: { arquivo: null } };
      const resPapSemArq = validarReserva(papSemArquivo, AREA_SAUDE, agoraPadrao);
      expect(resPapSemArq.valido).toBe(false);
      expect(resPapSemArq.erros).toContainEqual(
        expect.objectContaining({ campo: 'pap', mensagem: expect.stringMatching(/PAP/i) }),
      );
    });

    it('Saúde: rejeita PAP em formato não permitido (.docx) ou maior que 5 MB', () => {
      const papDocx = {
        ...rascunhoValidoSaude,
        pap: {
          arquivo: {
            name: 'plano.docx',
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            size: 1024,
          },
        },
      };
      const resDocx = validarReserva(papDocx, AREA_SAUDE, agoraPadrao);
      expect(resDocx.valido).toBe(false);
      expect(resDocx.erros).toContainEqual(
        expect.objectContaining({
          campo: 'pap',
          mensagem: 'O arquivo do PAP deve ser nos formatos JPG, PNG ou PDF',
        }),
      );

      const papGrande = {
        ...rascunhoValidoSaude,
        pap: {
          arquivo: {
            name: 'plano.pdf',
            type: 'application/pdf',
            size: 6 * 1024 * 1024, // 6 MB
          },
        },
      };
      const resGrande = validarReserva(papGrande, AREA_SAUDE, agoraPadrao);
      expect(resGrande.valido).toBe(false);
      expect(resGrande.erros).toContainEqual(
        expect.objectContaining({
          campo: 'pap',
          mensagem: 'O arquivo do PAP deve ter no máximo 5 MB',
        }),
      );
    });

    it('TI: ignora PAP e permite reserva sem PAP', () => {
      const rascunhoTI = {
        turma_id: 2,
        laboratorio_id: 1,
        data: '2026-10-05',
        grupos: [{ grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' }],
        pap: null,
      };

      const { valido, erros } = validarReserva(rascunhoTI, AREA_TI, agoraPadrao);
      expect(valido).toBe(true);
      expect(erros).toHaveLength(0);
    });

    it('Saúde: valida duração múltipla de 50 min (18:30–19:00 dá erro; 18:30–20:10 ok)', () => {
      const rascunho30min = {
        ...rascunhoValidoSaude,
        grupos: [{ grupo: 1, hora_inicio: '18:30', hora_fim: '19:00' }], // 30 min -> erro
      };
      const res30 = validarReserva(rascunho30min, AREA_SAUDE, agoraPadrao);
      expect(res30.valido).toBe(false);
      expect(res30.erros).toContainEqual(
        expect.objectContaining({
          campo: 'grupos[0]',
          mensagem: expect.stringMatching(/múltipla de 50/i),
        }),
      );

      const rascunho100min = {
        ...rascunhoValidoSaude,
        grupos: [{ grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' }], // 100 min -> ok
      };
      const res100 = validarReserva(rascunho100min, AREA_SAUDE, agoraPadrao);
      expect(res100.valido).toBe(true);
    });

    it('rejeita grupos com sobreposição de horários entre si', () => {
      const gruposSobrepostos = {
        ...rascunhoValidoSaude,
        grupos: [
          { grupo: 1, hora_inicio: '18:30', hora_fim: '19:20' },
          { grupo: 2, hora_inicio: '19:00', hora_fim: '19:50' },
        ],
      };
      const res = validarReserva(gruposSobrepostos, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'grupos[1]',
          mensagem: expect.stringMatching(/sobrepor/i),
        }),
      );
    });

    it('exige pelo menos 5 min de intervalo entre grupos da mesma turma', () => {
      const colados = {
        ...rascunhoValidoSaude,
        grupos: [
          { grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' },
          { grupo: 2, hora_inicio: '20:10', hora_fim: '21:00' },
        ],
      };
      const resColados = validarReserva(colados, AREA_SAUDE, agoraPadrao);
      expect(resColados.valido).toBe(false);
      expect(resColados.erros).toContainEqual(
        expect.objectContaining({
          campo: 'grupos[1]',
          mensagem: expect.stringMatching(/pelo menos 5 minutos de intervalo/i),
        }),
      );

      const comIntervalo = {
        ...rascunhoValidoSaude,
        grupos: [
          { grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' },
          { grupo: 2, hora_inicio: '20:15', hora_fim: '21:05' },
        ],
      };
      const resIntervalo = validarReserva(comIntervalo, AREA_SAUDE, agoraPadrao);
      expect(resIntervalo.erros.filter((e) => /intervalo|sobrepor/i.test(e.mensagem))).toEqual([]);
    });

    it('valida conflito com ocupados respeitando o buffer técnico da área', () => {
      const ocupados = [{ data: '2026-10-05', inicio: '18:30', fim: '19:20' }];

      // 19:24 está dentro do buffer de 5 min pós 19:20 -> erro
      const rascunhoConflito = {
        ...rascunhoValidoSaude,
        grupos: [{ grupo: 1, hora_inicio: '19:24', hora_fim: '20:14' }],
      };
      const resConflito = validarReserva(rascunhoConflito, AREA_SAUDE, agoraPadrao, ocupados);
      expect(resConflito.valido).toBe(false);
      expect(resConflito.erros).toContainEqual(
        expect.objectContaining({
          campo: 'grupos[0]',
          mensagem: expect.stringMatching(/conflita/i),
        }),
      );

      // 19:25 respeita exatamente os 5 min de buffer pós 19:20 -> ok
      const rascunhoBufferOk = {
        ...rascunhoValidoSaude,
        grupos: [{ grupo: 1, hora_inicio: '19:25', hora_fim: '20:15' }],
      };
      const resBufferOk = validarReserva(rascunhoBufferOk, AREA_SAUDE, agoraPadrao, ocupados);
      expect(resBufferOk.valido).toBe(true);
    });

    it('turma de 70 alunos fracionada em 2 grupos sequenciais na mesma data é aceita com sucesso', () => {
      const turmaFracionada70 = {
        ...rascunhoValidoSaude,
        grupos: [
          { grupo: 1, qtd_alunos: 35, hora_inicio: '18:30', hora_fim: '19:20' },
          { grupo: 2, qtd_alunos: 35, hora_inicio: '19:25', hora_fim: '20:15' },
        ],
      };
      const { valido, erros } = validarReserva(turmaFracionada70, AREA_SAUDE, agoraPadrao);
      expect(valido).toBe(true);
      expect(erros).toHaveLength(0);
    });

    it('valida antecedência mínima: 72 h exatas aceita; 71h59 rejeita', () => {
      const rascunho72h = {
        ...rascunhoValidoSaude,
        data: '2026-10-04',
        grupos: [{ grupo: 1, hora_inicio: '10:00', hora_fim: '11:40' }],
      };
      expect(validarReserva(rascunho72h, AREA_SAUDE, agoraPadrao).valido).toBe(true);

      const rascunho71h59 = {
        ...rascunhoValidoSaude,
        data: '2026-10-04',
        grupos: [{ grupo: 1, hora_inicio: '09:59', hora_fim: '11:39' }],
      };
      const res = validarReserva(rascunho71h59, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'data',
          mensagem: expect.stringMatching(/72 horas/i),
        }),
      );
    });

    it('valida antecedência máxima de 15 dias em Saúde e em TI (15º dia aceita; 16º dia rejeita)', () => {
      // 15º dia
      const dia15Saude = {
        ...rascunhoValidoSaude,
        data: '2026-10-16',
      };
      expect(validarReserva(dia15Saude, AREA_SAUDE, agoraPadrao).valido).toBe(true);

      // 16º dia Saúde
      const dia16Saude = {
        ...rascunhoValidoSaude,
        data: '2026-10-17',
      };
      const res16Saude = validarReserva(dia16Saude, AREA_SAUDE, agoraPadrao);
      expect(res16Saude.valido).toBe(false);
      expect(res16Saude.erros).toContainEqual(
        expect.objectContaining({
          campo: 'data',
          mensagem: expect.stringMatching(/15 dias/i),
        }),
      );

      // 16º dia TI
      const dia16TI = {
        turma_id: 2,
        laboratorio_id: 1,
        data: '2026-10-17',
        grupos: [{ grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      const res16TI = validarReserva(dia16TI, AREA_TI, agoraPadrao);
      expect(res16TI.valido).toBe(false);
      expect(res16TI.erros).toContainEqual(
        expect.objectContaining({
          campo: 'data',
          mensagem: expect.stringMatching(/15 dias/i),
        }),
      );
    });

    it('rejeita observação com mais de 500 caracteres', () => {
      const obsLonga = {
        ...rascunhoValidoSaude,
        observacao: 'A'.repeat(501),
      };
      const res = validarReserva(obsLonga, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'observacao',
          mensagem: 'A observação deve ter no máximo 500 caracteres',
        }),
      );
    });

    it('Saúde: rejeita turma de 70 alunos com 1 grupo quando informada a turma (exige 2 grupos)', () => {
      const rascunho1Grupo70 = {
        ...rascunhoValidoSaude,
        turma: { id: 1, qtd_alunos: 70 },
        grupos: [{ grupo: 1, hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      const res = validarReserva(rascunho1Grupo70, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'grupos',
          mensagem: 'Sua turma de 70 alunos precisa ser dividida em 2 grupos',
        }),
      );
    });

    it('Saúde: aceita turma de 70 alunos com 2 grupos de 35', () => {
      const rascunho2Grupos35 = {
        ...rascunhoValidoSaude,
        turma: { id: 1, qtd_alunos: 70 },
        grupos: [
          { grupo: 1, qtd_alunos: 35, hora_inicio: '18:30', hora_fim: '19:20' },
          { grupo: 2, qtd_alunos: 35, hora_inicio: '19:25', hora_fim: '20:15' },
        ],
      };
      const res = validarReserva(rascunho2Grupos35, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(true);
      expect(res.erros).toHaveLength(0);
    });

    it('Saúde: rejeita grupo com 40 alunos (excede a lotação padrão de 35 da área)', () => {
      const rascunhoGrupo40 = {
        ...rascunhoValidoSaude,
        grupos: [{ grupo: 1, qtd_alunos: 40, hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      const res = validarReserva(rascunhoGrupo40, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);
      expect(res.erros).toContainEqual(
        expect.objectContaining({
          campo: 'grupos',
          mensagem: expect.stringMatching(/excedendo a lotação máxima de 35 alunos/i),
        }),
      );
    });

    it('TI: aceita turma de 70 alunos com 1 grupo único (lotação padrão é null)', () => {
      const rascunhoTI70 = {
        turma_id: 2,
        turma: { id: 2, qtd_alunos: 70 },
        laboratorio_id: 1,
        data: '2026-10-05',
        grupos: [{ grupo: 1, qtd_alunos: 70, hora_inicio: '18:30', hora_fim: '20:10' }],
      };
      const res = validarReserva(rascunhoTI70, AREA_TI, agoraPadrao);
      expect(res.valido).toBe(true);
      expect(res.erros).toHaveLength(0);
    });

    it('deduplica mensagens de antecedência repetidas (uma por grupo) por campo + mensagem', () => {
      const rascunhoDoisGruposMenos72h = {
        ...rascunhoValidoSaude,
        data: '2026-10-04',
        grupos: [
          { grupo: 1, hora_inicio: '09:00', hora_fim: '09:50' },
          { grupo: 2, hora_inicio: '09:55', hora_fim: '10:45' },
        ],
      };
      // Ambos os grupos iniciam antes das 10:00 (antecedência < 72 h em relação a agoraPadrao 01/10 10:00)
      const res = validarReserva(rascunhoDoisGruposMenos72h, AREA_SAUDE, agoraPadrao);
      expect(res.valido).toBe(false);

      const errosData = res.erros.filter((e) => e.campo === 'data' && /72 horas/i.test(e.mensagem));
      // Sem repetição: exatamente 1 erro para 'data' com o aviso de 72 horas
      expect(errosData).toHaveLength(1);
    });

    it('lança erro se agora for ausente ou inválido', () => {
      expect(() => validarReserva(rascunhoValidoSaude, AREA_SAUDE, null)).toThrow(/agora/i);
      expect(() => validarReserva(rascunhoValidoSaude, AREA_SAUDE, undefined)).toThrow(/agora/i);
    });
  });
});
