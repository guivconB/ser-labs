import {
  AVISO_PAP_REMOVIDO_TI,
  RASCUNHO_INICIAL,
  rascunhoReducer,
  rascunhoTemDados,
} from './rascunho.js';

const AREA_SAUDE = {
  id: 1,
  codigo: 'SAUDE',
  nome: 'Saúde',
  antecedencia_min_horas: 72,
  antecedencia_max_dias: 15,
  lotacao_padrao: 35,
  duracao_bloco_min: 50,
  buffer_min: 5,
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
};

const TURMA_35 = {
  id: 2,
  curso: 'Enfermagem',
  disciplina: 'Semiologia',
  periodo: '3º',
  codigo: 'ENF030TNA',
  qtd_alunos: 35,
  turno: 'TARDE',
};

const TURMA_71 = {
  id: 6,
  curso: 'Medicina Veterinária',
  disciplina: 'Patologia Clínica',
  periodo: '5º',
  codigo: 'VET050TNA',
  qtd_alunos: 71,
  turno: 'TARDE',
};

const LAB_SAUDE_1 = {
  id: 2,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Anatomia 1',
  capacidade: 35,
  localizacao: 'Sala 701',
};

const LAB_SAUDE_2 = {
  id: 3,
  area_id: 1,
  area_codigo: 'SAUDE',
  nome: 'Anatomia 2',
  capacidade: 35,
  localizacao: 'Sala 702',
};

const LAB_TI = {
  id: 1,
  area_id: 2,
  area_codigo: 'TI',
  nome: 'Informática LAB 01',
  capacidade: 50,
  localizacao: 'Sala 701',
};

describe('rascunhoReducer (Gerenciador de Rascunho do Wizard)', () => {
  it('inicia com o RASCUNHO_INICIAL vazio', () => {
    const state = rascunhoReducer(undefined, { type: 'ACAO_DESCONHECIDA' });
    expect(state).toEqual(RASCUNHO_INICIAL);
    expect(rascunhoTemDados(state)).toBe(false);
  });

  describe('DEFINIR_TURMA', () => {
    it('define a turma sem calcular grupos quando a área ainda não foi escolhida', () => {
      const state = rascunhoReducer(RASCUNHO_INICIAL, {
        type: 'DEFINIR_TURMA',
        turma: TURMA_71,
      });

      expect(state.turma).toEqual(TURMA_71);
      expect(state.grupos).toEqual([]);
      expect(rascunhoTemDados(state)).toBe(true);
    });

    it('recalcula os grupos usando fracionar(turma.qtd_alunos, area) com horários nulos e manual: false se a área já estiver escolhida', () => {
      const comArea = {
        ...RASCUNHO_INICIAL,
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
      };

      const state = rascunhoReducer(comArea, {
        type: 'DEFINIR_TURMA',
        turma: TURMA_71,
      });

      expect(state.turma).toEqual(TURMA_71);
      expect(state.grupos).toEqual([
        {
          grupo: 1,
          qtd_alunos: 35,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
        {
          grupo: 2,
          qtd_alunos: 35,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
        {
          grupo: 3,
          qtd_alunos: 1,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
      ]);
    });

    it('recalcula para grupo único quando a área é TI (sem lotação padrão)', () => {
      const comAreaTI = {
        ...RASCUNHO_INICIAL,
        laboratorio: LAB_TI,
        area: AREA_TI,
      };

      const state = rascunhoReducer(comAreaTI, {
        type: 'DEFINIR_TURMA',
        payload: TURMA_71,
      });

      expect(state.grupos).toEqual([
        {
          grupo: 1,
          qtd_alunos: 71,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
      ]);
    });
  });

  describe('DEFINIR_LABORATORIO', () => {
    it('define laboratório e área, e calcula grupos se já houver turma', () => {
      const comTurma = rascunhoReducer(RASCUNHO_INICIAL, {
        type: 'DEFINIR_TURMA',
        turma: TURMA_71,
      });

      const state = rascunhoReducer(comTurma, {
        type: 'DEFINIR_LABORATORIO',
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
      });

      expect(state.laboratorio).toEqual(LAB_SAUDE_1);
      expect(state.area).toEqual(AREA_SAUDE);
      expect(state.grupos).toHaveLength(3);
      expect(state.grupos[0]).toMatchObject({
        grupo: 1,
        qtd_alunos: 35,
        hora_inicio: null,
        hora_fim: null,
        manual: false,
      });
    });

    it('mantém data, grupos e PAP quando troca para outro laboratório da MESMA área (Saúde -> Saúde)', () => {
      const arquivoPap = new File(['conteudo'], 'pap.pdf', { type: 'application/pdf' });
      const estadoSaude = {
        ...RASCUNHO_INICIAL,
        turma: TURMA_35,
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
        pap: arquivoPap,
        pap_codigo: 'PAP-123',
        data: '2026-11-20',
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: true,
          },
        ],
      };

      const novoEstado = rascunhoReducer(estadoSaude, {
        type: 'DEFINIR_LABORATORIO',
        laboratorio: LAB_SAUDE_2,
        area: AREA_SAUDE,
      });

      expect(novoEstado.laboratorio).toEqual(LAB_SAUDE_2);
      expect(novoEstado.data).toBe('2026-11-20');
      expect(novoEstado.grupos).toEqual(estadoSaude.grupos);
      expect(novoEstado.pap).toBe(arquivoPap);
      expect(novoEstado.pap_codigo).toBe('PAP-123');
      expect(novoEstado.aviso).toBeNull();
    });

    it('quando a área muda (Saúde -> TI): limpa data, recalcula grupos, descarta PAP/pap_codigo e emite aviso', () => {
      const arquivoPap = new File(['conteudo'], 'pap.pdf', { type: 'application/pdf' });
      const estadoSaude = {
        ...RASCUNHO_INICIAL,
        turma: TURMA_71,
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
        pap: arquivoPap,
        pap_codigo: 'PAP-001',
        data: '2026-11-20',
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: true,
          },
          {
            grupo: 2,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '14:45',
            hora_fim: '16:25',
            manual: false,
          },
          {
            grupo: 3,
            qtd_alunos: 1,
            turno: 'TARDE',
            hora_inicio: '16:30',
            hora_fim: '17:20',
            manual: false,
          },
        ],
      };

      const novoEstado = rascunhoReducer(estadoSaude, {
        type: 'DEFINIR_LABORATORIO',
        laboratorio: LAB_TI,
        area: AREA_TI,
      });

      expect(novoEstado.laboratorio).toEqual(LAB_TI);
      expect(novoEstado.area).toEqual(AREA_TI);
      expect(novoEstado.data).toBe('');
      expect(novoEstado.grupos).toEqual([
        {
          grupo: 1,
          qtd_alunos: 71,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
      ]);
      expect(novoEstado.pap).toBeNull();
      expect(novoEstado.pap_codigo).toBe('');
      expect(novoEstado.aviso).toBe(AVISO_PAP_REMOVIDO_TI);
    });

    it('quando muda para TI sem PAP nem pap_codigo, não emite aviso de remoção de PAP', () => {
      const estadoSaudeSemPap = {
        ...RASCUNHO_INICIAL,
        turma: TURMA_35,
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
        pap: null,
        pap_codigo: '',
        data: '2026-11-20',
      };

      const novoEstado = rascunhoReducer(estadoSaudeSemPap, {
        type: 'DEFINIR_LABORATORIO',
        laboratorio: LAB_TI,
        area: AREA_TI,
      });

      expect(novoEstado.aviso).toBeNull();
      expect(novoEstado.data).toBe('');
    });
  });

  describe('DEFINIR_DATA', () => {
    it('define a data e limpa os horários dos grupos mantendo a divisão', () => {
      const estadoComHorarios = {
        ...RASCUNHO_INICIAL,
        turma: TURMA_71,
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
        data: '2026-11-18',
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: true,
          },
          {
            grupo: 2,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '14:45',
            hora_fim: '16:25',
            manual: false,
          },
          {
            grupo: 3,
            qtd_alunos: 1,
            turno: 'TARDE',
            hora_inicio: '16:30',
            hora_fim: '17:20',
            manual: false,
          },
        ],
      };

      const novoEstado = rascunhoReducer(estadoComHorarios, {
        type: 'DEFINIR_DATA',
        data: '2026-11-22',
      });

      expect(novoEstado.data).toBe('2026-11-22');
      expect(novoEstado.grupos).toEqual([
        {
          grupo: 1,
          qtd_alunos: 35,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
        {
          grupo: 2,
          qtd_alunos: 35,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
        {
          grupo: 3,
          qtd_alunos: 1,
          turno: 'TARDE',
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        },
      ]);
    });
  });

  describe('DEFINIR_GRUPOS', () => {
    it('atualiza os grupos inicialmente sem marcar manual: true na sugestão automática', () => {
      const estadoBase = {
        ...RASCUNHO_INICIAL,
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: null,
            hora_fim: null,
            manual: false,
          },
          {
            grupo: 2,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: null,
            hora_fim: null,
            manual: false,
          },
        ],
      };

      const sugerido = rascunhoReducer(estadoBase, {
        type: 'DEFINIR_GRUPOS',
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: false,
          },
          {
            grupo: 2,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '14:45',
            hora_fim: '16:25',
            manual: false,
          },
        ],
      });

      expect(sugerido.grupos[0].manual).toBe(false);
      expect(sugerido.grupos[1].manual).toBe(false);
    });

    it('marca manual: true apenas no grupo cujo horário foi alterado manualmente pelo docente', () => {
      const estadoComSugestao = {
        ...RASCUNHO_INICIAL,
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: false,
          },
          {
            grupo: 2,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '14:45',
            hora_fim: '16:25',
            manual: false,
          },
        ],
      };

      const alterado = rascunhoReducer(estadoComSugestao, {
        type: 'DEFINIR_GRUPOS',
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: false,
          },
          { grupo: 2, qtd_alunos: 35, turno: 'TARDE', hora_inicio: '15:00', hora_fim: '16:40' },
        ],
      });

      expect(alterado.grupos[0].manual).toBe(false);
      expect(alterado.grupos[1].manual).toBe(true);
      expect(alterado.grupos[1].hora_inicio).toBe('15:00');
      expect(alterado.grupos[1].hora_fim).toBe('16:40');
    });

    it('suporta atualização direta de um grupo específico marcando manual: true', () => {
      const estadoComSugestao = {
        ...RASCUNHO_INICIAL,
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: false,
          },
        ],
      };

      const alterado = rascunhoReducer(estadoComSugestao, {
        type: 'DEFINIR_GRUPOS',
        payload: { grupo: 1, hora_inicio: '13:50', hora_fim: '15:30' },
      });

      expect(alterado.grupos[0]).toMatchObject({
        grupo: 1,
        hora_inicio: '13:50',
        hora_fim: '15:30',
        manual: true,
      });
    });
  });

  describe('DEFINIR_PAP, DEFINIR_PAP_CODIGO e DEFINIR_OBSERVACAO', () => {
    it('define o arquivo do PAP', () => {
      const file = new File(['dados'], 'aula.pdf', { type: 'application/pdf' });
      const state = rascunhoReducer(RASCUNHO_INICIAL, {
        type: 'DEFINIR_PAP',
        pap: file,
      });
      expect(state.pap).toBe(file);
    });

    it('define pap_codigo truncando em no máximo 30 caracteres', () => {
      const longo = 'A'.repeat(45);
      const state = rascunhoReducer(RASCUNHO_INICIAL, {
        type: 'DEFINIR_PAP_CODIGO',
        pap_codigo: longo,
      });
      expect(state.pap_codigo).toHaveLength(30);
      expect(state.pap_codigo).toBe('A'.repeat(30));
    });

    it('define observacao truncando em no máximo 500 caracteres', () => {
      const longo = 'B'.repeat(600);
      const state = rascunhoReducer(RASCUNHO_INICIAL, {
        type: 'DEFINIR_OBSERVACAO',
        observacao: longo,
      });
      expect(state.observacao).toHaveLength(500);
      expect(state.observacao).toBe('B'.repeat(500));
    });
  });

  describe('LIMPAR_AVISO e REINICIAR', () => {
    it('LIMPAR_AVISO reseta apenas o aviso para null', () => {
      const comAviso = {
        ...RASCUNHO_INICIAL,
        observacao: 'Teste',
        aviso: AVISO_PAP_REMOVIDO_TI,
      };

      const limpo = rascunhoReducer(comAviso, { type: 'LIMPAR_AVISO' });
      expect(limpo.aviso).toBeNull();
      expect(limpo.observacao).toBe('Teste');
    });

    it('REINICIAR volta todo o estado para RASCUNHO_INICIAL', () => {
      const preenchido = {
        turma: TURMA_35,
        laboratorio: LAB_SAUDE_1,
        area: AREA_SAUDE,
        pap: new File(['1'], 'a.pdf', { type: 'application/pdf' }),
        pap_codigo: '123',
        data: '2026-11-20',
        grupos: [
          {
            grupo: 1,
            qtd_alunos: 35,
            turno: 'TARDE',
            hora_inicio: '13:00',
            hora_fim: '14:40',
            manual: true,
          },
        ],
        observacao: 'Obs',
        aviso: 'Aviso',
      };

      const reiniciado = rascunhoReducer(preenchido, { type: 'REINICIAR' });
      expect(reiniciado).toEqual(RASCUNHO_INICIAL);
    });

    it('DEFINIR_MODO_TURMA limpa turma e grupos ao trocar de modo', () => {
      const preenchido = {
        ...RASCUNHO_INICIAL,
        modoTurmaManual: false,
        turma: TURMA_35,
        grupos: [{ grupo: 1, qtd_alunos: 35 }],
      };

      const manual = rascunhoReducer(preenchido, {
        type: 'DEFINIR_MODO_TURMA',
        modoTurmaManual: true,
      });
      expect(manual.modoTurmaManual).toBe(true);
      expect(manual.turma).toBeNull();
      expect(manual.grupos).toEqual([]);
    });
  });
});
