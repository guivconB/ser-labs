import { fracionar } from '@/entities/reserva';

export const RASCUNHO_INICIAL = {
  modoTurmaManual: false,
  turma: null, // { id, curso, disciplina, periodo, codigo, turma, qtd_alunos, ... }
  laboratorio: null, // { id, nome, capacidade, descricao, localizacao, equipamentos, foto_url }
  area: null, // { id, nome, codigo: 'SAUDE'|'TI', antecedencia_min_horas, antecedencia_max_dias, duracao_bloco_min, buffer_min }
  pap: null, // File instance (obrigatório se Saúde)
  pap_codigo: '', // string opcional (até 30 caracteres)
  data: '', // 'YYYY-MM-DD'
  grupos: [], // [{ grupo: 1, qtd_alunos: 35, turno: 'MANHA'|'TARDE'|'NOITE', hora_inicio: '13:00', hora_fim: '14:40', manual: false }]
  observacao: '', // string (até 500 caracteres)
  aviso: null, // mensagem temporária para toast
};

export const AVISO_PAP_REMOVIDO_TI = 'O PAP foi removido porque o laboratório não é de Saúde';

export function criarGruposIniciais(turma, area) {
  if (!turma || !area) return [];
  return fracionar(turma.qtd_alunos, area).map((item) => ({
    grupo: item.grupo,
    qtd_alunos: item.qtd_alunos,
    turno: turma.turno ?? null,
    hora_inicio: null,
    hora_fim: null,
    manual: false,
  }));
}

export function rascunhoTemDados(rascunho) {
  if (!rascunho || typeof rascunho !== 'object') return false;
  return Boolean(
    rascunho.modoTurmaManual ||
    rascunho.turma !== null ||
    rascunho.laboratorio !== null ||
    rascunho.area !== null ||
    rascunho.pap !== null ||
    (rascunho.pap_codigo && rascunho.pap_codigo.trim() !== '') ||
    (rascunho.data && rascunho.data.trim() !== '') ||
    (Array.isArray(rascunho.grupos) && rascunho.grupos.length > 0) ||
    (rascunho.observacao && rascunho.observacao.trim() !== ''),
  );
}

export function normalizarRascunhoParaValidacao(rascunho) {
  if (!rascunho || typeof rascunho !== 'object') return rascunho;
  const pap = rascunho.pap;
  const papNormalizado =
    pap && typeof pap === 'object' && 'arquivo' in pap ? pap : pap ? { arquivo: pap } : null;

  return {
    ...rascunho,
    pap: papNormalizado,
  };
}

function extrairCampo(action, chave) {
  if (!action || typeof action !== 'object') return undefined;
  if (chave in action) {
    return action[chave];
  }
  if (action.payload && typeof action.payload === 'object' && chave in action.payload) {
    return action.payload[chave];
  }
  return action.payload;
}

function resolverArea(action, laboratorio) {
  if (!action || typeof action !== 'object') return null;
  if ('area' in action && action.area !== undefined) {
    return action.area;
  }
  if (action.payload && typeof action.payload === 'object' && 'area' in action.payload) {
    return action.payload.area;
  }
  if (laboratorio?.area && typeof laboratorio.area === 'object') {
    return laboratorio.area;
  }
  return null;
}

export function rascunhoReducer(state = RASCUNHO_INICIAL, action = {}) {
  switch (action.type) {
    case 'DEFINIR_MODO_TURMA': {
      const modoTurmaManual = Boolean(extrairCampo(action, 'modoTurmaManual'));
      if (modoTurmaManual === state.modoTurmaManual) return state;
      return {
        ...state,
        modoTurmaManual,
        turma: null,
        grupos: [],
      };
    }

    case 'DEFINIR_TURMA': {
      const turma = extrairCampo(action, 'turma') ?? null;
      const grupos =
        turma && state.area ? criarGruposIniciais(turma, state.area) : !turma ? [] : state.grupos;

      return {
        ...state,
        turma,
        grupos,
      };
    }

    case 'DEFINIR_LABORATORIO': {
      const laboratorio = extrairCampo(action, 'laboratorio') ?? null;
      const novaArea = resolverArea(action, laboratorio);

      const codigoAnterior = state.area?.codigo ?? state.area?.id ?? null;
      const codigoNovo = novaArea?.codigo ?? novaArea?.id ?? null;
      const areaMudou = codigoAnterior !== codigoNovo;

      let data = state.data;
      let grupos = state.grupos;

      if (areaMudou) {
        data = '';
        grupos = state.turma && novaArea ? criarGruposIniciais(state.turma, novaArea) : [];
      } else if (grupos.length === 0 && state.turma && novaArea) {
        grupos = criarGruposIniciais(state.turma, novaArea);
      }

      let pap = state.pap;
      let pap_codigo = state.pap_codigo;
      let aviso = state.aviso;

      const tinhaPap = Boolean(state.pap) || Boolean(state.pap_codigo);
      if (novaArea?.codigo === 'TI' && tinhaPap) {
        pap = null;
        pap_codigo = '';
        aviso = AVISO_PAP_REMOVIDO_TI;
      }

      return {
        ...state,
        laboratorio,
        area: novaArea,
        data,
        grupos,
        pap,
        pap_codigo,
        aviso,
      };
    }

    case 'DEFINIR_DATA': {
      const rawData = extrairCampo(action, 'data');
      const data = typeof rawData === 'string' ? rawData : '';
      const gruposBase =
        state.grupos.length > 0
          ? state.grupos
          : state.turma && state.area
            ? criarGruposIniciais(state.turma, state.area)
            : [];

      return {
        ...state,
        data,
        grupos: gruposBase.map((g) => ({
          ...g,
          hora_inicio: null,
          hora_fim: null,
          manual: false,
        })),
      };
    }

    case 'DEFINIR_GRUPOS': {
      const rawGrupos = extrairCampo(action, 'grupos');

      // Suporta atualização de um único grupo via payload: { grupo: 1, ... }
      if (
        !Array.isArray(rawGrupos) &&
        action.payload &&
        typeof action.payload === 'object' &&
        'grupo' in action.payload
      ) {
        const item = action.payload;
        const manualFlag =
          typeof action.manual === 'boolean'
            ? action.manual
            : typeof action.payload?.manual === 'boolean'
              ? action.payload.manual
              : true;

        const novos = state.grupos.map((g) => {
          if (g.grupo !== item.grupo) return g;
          return {
            ...g,
            ...item,
            manual: manualFlag,
          };
        });
        return {
          ...state,
          grupos: novos,
        };
      }

      const listaCandidata = Array.isArray(rawGrupos) ? rawGrupos : [];
      const manualExplicitoNaAcao =
        typeof action.manual === 'boolean'
          ? action.manual
          : typeof action.payload?.manual === 'boolean'
            ? action.payload.manual
            : undefined;

      const novosGrupos = listaCandidata.map((novoGrupo, idx) => {
        const anterior =
          state.grupos.find((item) => item.grupo === novoGrupo.grupo) ?? state.grupos[idx];

        const tinhaHorarioAnterior = Boolean(anterior?.hora_inicio || anterior?.hora_fim);
        const alterouHorario =
          tinhaHorarioAnterior &&
          (novoGrupo.hora_inicio !== anterior.hora_inicio ||
            novoGrupo.hora_fim !== anterior.hora_fim);

        let manual = Boolean(novoGrupo.manual);
        if (manualExplicitoNaAcao !== undefined) {
          manual = manualExplicitoNaAcao;
        } else if (alterouHorario) {
          manual = true;
        } else if (anterior?.manual && novoGrupo.manual === undefined) {
          manual = true;
        }

        return {
          ...anterior,
          ...novoGrupo,
          grupo: novoGrupo.grupo ?? anterior?.grupo ?? idx + 1,
          manual,
        };
      });

      return {
        ...state,
        grupos: novosGrupos,
      };
    }

    case 'DEFINIR_PAP': {
      const pap = extrairCampo(action, 'pap') ?? null;
      return {
        ...state,
        pap,
      };
    }

    case 'DEFINIR_PAP_CODIGO': {
      const raw = extrairCampo(action, 'pap_codigo');
      const pap_codigo = String(raw ?? '').slice(0, 30);
      return {
        ...state,
        pap_codigo,
      };
    }

    case 'DEFINIR_OBSERVACAO': {
      const raw = extrairCampo(action, 'observacao');
      const observacao = String(raw ?? '').slice(0, 500);
      return {
        ...state,
        observacao,
      };
    }

    case 'REINICIAR': {
      return {
        ...RASCUNHO_INICIAL,
        grupos: [],
      };
    }

    case 'LIMPAR_AVISO': {
      return {
        ...state,
        aviso: null,
      };
    }

    default:
      return state;
  }
}
