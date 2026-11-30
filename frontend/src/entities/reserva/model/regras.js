/**
 * Regras puras de negócio para agendamento de laboratórios no SERLabs.
 *
 * Todas as funções são puras (sem Date.now() ou relógio do sistema).
 * O "agora" sempre entra como parâmetro para garantir testabilidade total.
 * Datas sempre como 'YYYY-MM-DD' e horas como 'HH:MM' em tempo local,
 * sem uso de toISOString() para evitar deslocamento de fuso horário.
 */

import { timeToMinutes } from '@/shared/lib';

export { timeToMinutes };

function pad2(value) {
  return String(value).padStart(2, '0');
}

/**
 * Converte minutos a partir de 00:00 para 'HH:MM'.
 */
export function minutesToTime(totalMinutes) {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return '00:00';
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Decompõe uma string de data 'YYYY-MM-DD' em componentes numéricos locais.
 */
export function parseDateParts(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/**
 * Normaliza o parâmetro `agora` em componentes de tempo local { year, month, day, hour, minute }.
 * Lança erro explícito se o parâmetro for omitido ou inválido.
 */
export function normalizeAgora(agora) {
  if (!agora) {
    throw new Error('Parâmetro agora é obrigatório e deve ser uma data válida');
  }

  if (agora instanceof Date) {
    if (Number.isNaN(agora.getTime())) {
      throw new Error('Parâmetro agora é obrigatório e deve ser uma data válida');
    }
    return {
      year: agora.getFullYear(),
      month: agora.getMonth() + 1,
      day: agora.getDate(),
      hour: agora.getHours(),
      minute: agora.getMinutes(),
      dateStr: `${agora.getFullYear()}-${pad2(agora.getMonth() + 1)}-${pad2(agora.getDate())}`,
      timeStr: `${pad2(agora.getHours())}:${pad2(agora.getMinutes())}`,
      timestamp: agora.getTime(),
    };
  }

  if (typeof agora === 'string') {
    const trimmed = agora.trim();
    if (trimmed.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return normalizeAgora(parsed);
      }
    }

    let dStr = trimmed;
    let tStr = '00:00';
    if (dStr.includes('T') || dStr.includes(' ')) {
      const parts = dStr.includes('T') ? dStr.split('T') : dStr.split(' ');
      dStr = parts[0];
      tStr = parts[1] || '00:00';
    }
    const dParts = parseDateParts(dStr);
    const mins = timeToMinutes(tStr);
    if (dParts && mins !== null) {
      const hour = Math.floor(mins / 60);
      const minute = mins % 60;
      const dateObj = new Date(dParts.year, dParts.month - 1, dParts.day, hour, minute, 0, 0);
      return {
        year: dParts.year,
        month: dParts.month,
        day: dParts.day,
        hour,
        minute,
        dateStr: `${dParts.year}-${pad2(dParts.month)}-${pad2(dParts.day)}`,
        timeStr: `${pad2(hour)}:${pad2(minute)}`,
        timestamp: dateObj.getTime(),
      };
    }
  }

  if (
    typeof agora === 'object' &&
    agora !== null &&
    Number.isInteger(agora.year) &&
    Number.isInteger(agora.month) &&
    Number.isInteger(agora.day) &&
    typeof agora.dateStr === 'string' &&
    Number.isFinite(agora.timestamp)
  ) {
    return agora;
  }

  throw new Error('Parâmetro agora é obrigatório e deve ser uma data válida');
}

/**
 * Calcula a data limite máxima somando dias no calendário (sem soma de milissegundos, imune a DST).
 * Retorna uma string 'YYYY-MM-DD'.
 */
export function calcularDataLimite(agora, maxDias) {
  const current = normalizeAgora(agora);
  const dias = Number(maxDias);
  if (!Number.isFinite(dias)) return null;
  const limiteObj = new Date(current.year, current.month - 1, current.day + dias);
  return `${limiteObj.getFullYear()}-${pad2(limiteObj.getMonth() + 1)}-${pad2(limiteObj.getDate())}`;
}

/**
 * diaPermitido(dataISO, area, agora, ultimoHorario = '22:00') → { permitido, motivo }
 *
 * Avalia se uma data ('YYYY-MM-DD' ou com horário) é elegível para reserva,
 * considerando:
 * 1. Data no passado.
 * 2. Antecedência mínima (mínimo de 72 h para Saúde e TI).
 * 3. Antecedência máxima (máximo de 15 dias para Saúde e TI, decisão da PO).
 */
export function diaPermitido(dataISO, area, agora, ultimoHorario = '22:00') {
  if (!dataISO || typeof dataISO !== 'string') {
    return { permitido: false, motivo: 'Data inválida' };
  }

  let datePart = dataISO.trim();
  let timePart = null;

  if (datePart.includes('T') || datePart.includes(' ')) {
    const parts = datePart.includes('T') ? datePart.split('T') : datePart.split(' ');
    datePart = parts[0];
    timePart = parts[1] || null;
  }

  const dParts = parseDateParts(datePart);
  if (!dParts) {
    return { permitido: false, motivo: 'Data inválida' };
  }

  const current = normalizeAgora(agora);

  // 1. Passado (data anterior ao dia de hoje)
  if (datePart < current.dateStr) {
    return { permitido: false, motivo: 'Não é permitido agendar em datas passadas' };
  }

  const minNoticeHours = Number(area?.antecedencia_min_horas ?? 72);
  const minNoticeMs = minNoticeHours * 60 * 60 * 1000;
  const earliestAllowedMs = current.timestamp + minNoticeMs;

  // 2. Antecedência mínima
  if (timePart) {
    const timeMins = timeToMinutes(timePart);
    if (timeMins === null) {
      return { permitido: false, motivo: 'Horário inválido' };
    }
    const targetMs = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      Math.floor(timeMins / 60),
      timeMins % 60,
      0,
      0,
    ).getTime();

    if (targetMs < earliestAllowedMs) {
      return {
        permitido: false,
        motivo: `Todos os horários devem começar com pelo menos ${minNoticeHours} horas de antecedência`,
      };
    }
  } else {
    // Para seleção do dia no calendário: avalia se o último horário de início possível
    // ainda atende à antecedência mínima requerida.
    // Em áreas com bloco (ex.: Saúde com 50 min), o último início possível é ultimoHorario - duracao_bloco_min.
    const ultMins = timeToMinutes(ultimoHorario) ?? 22 * 60;
    const blocoMin = area?.duracao_bloco_min != null ? Number(area.duracao_bloco_min) : 0;
    const targetStartMins = blocoMin > 0 ? ultMins - blocoMin : ultMins;

    const latestStartMs = new Date(
      dParts.year,
      dParts.month - 1,
      dParts.day,
      Math.floor(targetStartMins / 60),
      targetStartMins % 60,
      0,
      0,
    ).getTime();

    if (latestStartMs < earliestAllowedMs) {
      return {
        permitido: false,
        motivo: `Todos os horários devem começar com pelo menos ${minNoticeHours} horas de antecedência`,
      };
    }
  }

  // 3. Antecedência máxima (15 dias em Saúde e TI, decisão da PO)
  const maxDays = area?.antecedencia_max_dias == null ? null : Number(area.antecedencia_max_dias);

  if (maxDays !== null && Number.isFinite(maxDays)) {
    const dataLimiteStr = calcularDataLimite(current, maxDays);
    if (datePart > dataLimiteStr) {
      const nomeArea = area?.nome ? ` de ${area.nome}` : '';
      return {
        permitido: false,
        motivo: `Laboratórios${nomeArea} aceitam reservas com no máximo ${maxDays} dias de antecedência`,
      };
    }
  }

  return { permitido: true, motivo: null };
}

/**
 * gerarBlocos(inicio, fim, area) → [{ inicio, fim, hora_inicio, hora_fim }]
 *
 * Gera os blocos de aula de um grupo no intervalo:
 * - Em Saúde: blocos de duracao_bloco_min (50 min) colados, sem buffer entre eles
 *   (decisão da PO, 09/11/2026). Ex.: 18:30–20:10 = 18:30–19:20 e 19:20–20:10.
 *   O buffer_min vale só contra outras reservas e entre grupos diferentes da mesma turma.
 * - Em TI: sem bloco fixo (duracao_bloco_min = NULL), devolve o intervalo contínuo único.
 */
export function gerarBlocos(inicio, fim, area) {
  const startMins = timeToMinutes(inicio);
  const endMins = timeToMinutes(fim);

  if (startMins === null || endMins === null || endMins <= startMins) {
    return [];
  }

  const blocoMin = area?.duracao_bloco_min != null ? Number(area.duracao_bloco_min) : null;

  // TI ou sem duração de bloco fixo: bloco contínuo
  if (blocoMin === null || blocoMin <= 0) {
    return [
      {
        inicio,
        fim,
        hora_inicio: inicio,
        hora_fim: fim,
      },
    ];
  }

  const blocos = [];
  let cursor = startMins;

  while (cursor + blocoMin <= endMins) {
    const bInicio = minutesToTime(cursor);
    const bFim = minutesToTime(cursor + blocoMin);
    blocos.push({
      inicio: bInicio,
      fim: bFim,
      hora_inicio: bInicio,
      hora_fim: bFim,
    });
    cursor += blocoMin;
  }

  return blocos;
}

/**
 * temConflito(proposto, ocupados, bufferMin) → boolean
 *
 * Verifica se um horário proposto ({ inicio, fim }) colide com qualquer bloco ocupado,
 * respeitando o buffer técnico obrigatório (ex.: 5 minutos).
 */
export function temConflito(proposto, ocupados, bufferMin = 0) {
  if (!proposto || !Array.isArray(ocupados) || ocupados.length === 0) {
    return false;
  }

  const propStart = timeToMinutes(proposto.inicio || proposto.hora_inicio);
  const propEnd = timeToMinutes(proposto.fim || proposto.hora_fim);

  if (propStart === null || propEnd === null || propEnd <= propStart) {
    return false;
  }

  const buffer =
    typeof bufferMin === 'object' && bufferMin !== null
      ? Number(bufferMin.buffer_min ?? 0)
      : Number(bufferMin ?? 0);

  for (const oc of ocupados) {
    if (!oc) continue;

    // Se ambos tiverem data e forem dias distintos, não colidem
    if (proposto.data && oc.data && proposto.data !== oc.data) {
      continue;
    }

    const ocStart = timeToMinutes(oc.inicio || oc.hora_inicio);
    const ocEnd = timeToMinutes(oc.fim || oc.hora_fim);

    if (ocStart === null || ocEnd === null || ocEnd <= ocStart) {
      continue;
    }

    // Não conflita se: propEnd + buffer <= ocStart  OU  propStart >= ocEnd + buffer
    if (propStart < ocEnd + buffer && propEnd + buffer > ocStart) {
      return true;
    }
  }

  return false;
}

/**
 * fracionar(qtdAlunos, lotacao = 35) → [{ grupo, qtd_alunos }]
 *
 * Divide turmas que ultrapassam a lotação padrão (ex.: Saúde = 35) em grupos sequenciais.
 * Ex.:
 * - 35 alunos → 1 grupo de 35
 * - 36 alunos → grupo 1: 35, grupo 2: 1
 * - 70 alunos → grupo 1: 35, grupo 2: 35
 * - 71 alunos → grupo 1: 35, grupo 2: 35, grupo 3: 1 (conforme backend Math.ceil(71/35) = 3)
 */
export function fracionar(qtdAlunos, lotacao = 35) {
  const qtd = Number(qtdAlunos);
  if (!Number.isFinite(qtd) || qtd <= 0) {
    return [];
  }

  let capacity = null;
  if (typeof lotacao === 'object' && lotacao !== null) {
    capacity = lotacao.lotacao_padrao != null ? Number(lotacao.lotacao_padrao) : null;
  } else if (lotacao !== null && lotacao !== undefined) {
    capacity = Number(lotacao);
  }

  if (capacity === null || capacity <= 0) {
    return [{ grupo: 1, qtd_alunos: qtd }];
  }

  const groupCount = Math.ceil(qtd / capacity);
  return Array.from({ length: groupCount }, (_, index) => ({
    grupo: index + 1,
    qtd_alunos: Math.min(capacity, qtd - index * capacity),
  }));
}

/**
 * Tipos MIME e tamanho máximo aceitos para o arquivo do PAP.
 */
const TIPOS_PAP_PERMITIDOS = ['image/jpeg', 'image/png', 'application/pdf'];
const TAMANHO_MAX_PAP_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * validarReserva(rascunho, area, agora, ocupados = []) → { valido, erros }
 *
 * Valida o rascunho de uma reserva contra as regras e decisões da PO (09/11/2026):
 * - Um laboratório e uma única data por pedido.
 * - Turma, laboratório e data obrigatórios.
 * - Quando `rascunho.turma` com `qtd_alunos` for informado, valida o fracionamento obrigatório
 *   (a tela deve mandar o objeto `turma` completo com `qtd_alunos`).
 * - Em cada grupo, qtd_alunos não pode exceder a lotação padrão da área (quando configurada).
 * - Data e horários dentro da antecedência mínima (72 h) e máxima (15 dias).
 * - PAP como arquivo obrigatório somente em Saúde (JPG, PNG ou PDF até 5 MB).
 * - Cada grupo com hora_fim > hora_inicio; em Saúde duração múltipla de 50 min.
 * - Grupos não se sobrepõem, têm pelo menos buffer_min (5 min) entre si e não conflitam
 *   com ocupados considerando o buffer técnico.
 * - Observação opcional de até 500 caracteres.
 */
export function validarReserva(rascunho, area, agora, ocupados = []) {
  // Lança erro caso `agora` seja omitido ou inválido (exigência da PO)
  normalizeAgora(agora);

  const erros = [];

  if (!rascunho || typeof rascunho !== 'object') {
    return {
      valido: false,
      erros: [{ campo: 'geral', mensagem: 'Dados da reserva não fornecidos' }],
    };
  }

  const isHealth = area?.codigo === 'SAUDE';

  // 1. Turma obrigatória (pré-cadastrada ou digitada manualmente)
  if (!rascunho.turma_id && !rascunho.turma) {
    erros.push({ campo: 'turma', mensagem: 'Selecione uma turma para a reserva' });
  } else if (
    typeof rascunho.turma === 'object' &&
    rascunho.turma !== null &&
    rascunho.turma.manual
  ) {
    const turmaManual = rascunho.turma;
    const cursoStr = String(turmaManual.curso ?? '').trim();
    const discStr = String(turmaManual.disciplina ?? '').trim();
    const turmaStr = String(turmaManual.turma ?? turmaManual.codigo ?? '').trim();
    const qtdNum = Number(turmaManual.qtd_alunos);

    if (!turmaStr) {
      erros.push({ campo: 'turma', mensagem: 'Informe o nome ou código da turma' });
    } else if (turmaStr.length > 60) {
      erros.push({ campo: 'turma', mensagem: 'Turma deve ter no máximo 60 caracteres' });
    }
    if (!cursoStr) {
      erros.push({ campo: 'curso', mensagem: 'Informe o curso da reserva' });
    } else if (cursoStr.length > 120) {
      erros.push({ campo: 'curso', mensagem: 'Curso deve ter no máximo 120 caracteres' });
    }
    if (isHealth && !discStr) {
      erros.push({
        campo: 'disciplina',
        mensagem: 'Disciplina é obrigatória para laboratórios de Saúde',
      });
    } else if (discStr.length > 120) {
      erros.push({ campo: 'disciplina', mensagem: 'Disciplina deve ter no máximo 120 caracteres' });
    }
    if (!Number.isInteger(qtdNum) || qtdNum < 1 || qtdNum > 65535) {
      erros.push({
        campo: 'qtd_alunos',
        mensagem: 'Informe uma quantidade inteira de alunos entre 1 e 65535',
      });
    }
  }

  // 2. Laboratório obrigatório
  if (!rascunho.laboratorio_id && !rascunho.laboratorio) {
    erros.push({ campo: 'laboratorio', mensagem: 'Selecione um laboratório para a reserva' });
  }

  // 3. Validação de data (apenas UMA data permitida)
  let dataPrincipal = null;

  if (Array.isArray(rascunho.datas) && rascunho.datas.length > 1) {
    erros.push({ campo: 'data', mensagem: 'Apenas uma data é permitida por reserva' });
  } else if (Array.isArray(rascunho.data) && rascunho.data.length > 1) {
    erros.push({ campo: 'data', mensagem: 'Apenas uma data é permitida por reserva' });
  } else {
    const rawData = Array.isArray(rascunho.data)
      ? rascunho.data[0]
      : Array.isArray(rascunho.datas)
        ? rascunho.datas[0]
        : rascunho.data;

    if (!rawData || typeof rawData !== 'string' || !rawData.trim()) {
      erros.push({ campo: 'data', mensagem: 'Selecione uma data para a reserva' });
    } else {
      dataPrincipal = rawData.trim();
      if (!parseDateParts(dataPrincipal)) {
        erros.push({ campo: 'data', mensagem: 'Data da reserva inválida' });
        dataPrincipal = null;
      }
    }
  }

  // Validação da data em relação a passado e limite de 15 dias
  let dataPermitida = false;
  if (dataPrincipal) {
    const resDia = diaPermitido(dataPrincipal, area, agora);
    if (!resDia.permitido) {
      erros.push({ campo: 'data', mensagem: resDia.motivo });
    } else {
      dataPermitida = true;
    }
  }

  // 4. Validação de PAP (opcional em todas as áreas; se houver arquivo, valida tipo e tamanho)
  const arquivo =
    rascunho.pap && typeof rascunho.pap === 'object' && 'arquivo' in rascunho.pap
      ? rascunho.pap.arquivo
      : rascunho.pap;
  if (arquivo) {
    const tipo = (arquivo.type || '').toLowerCase();
    const nome = arquivo.name || '';
    const extensao = nome.split('.').pop()?.toLowerCase();

    const tipoValido =
      TIPOS_PAP_PERMITIDOS.includes(tipo) ||
      (['jpg', 'jpeg'].includes(extensao) && (!tipo || tipo === 'image/jpeg')) ||
      (extensao === 'png' && (!tipo || tipo === 'image/png')) ||
      (extensao === 'pdf' && (!tipo || tipo === 'application/pdf'));

    if (!tipoValido) {
      erros.push({
        campo: 'pap',
        mensagem: 'O arquivo do PAP deve ser nos formatos JPG, PNG ou PDF',
      });
    }

    if (typeof arquivo.size === 'number' && arquivo.size > TAMANHO_MAX_PAP_BYTES) {
      erros.push({
        campo: 'pap',
        mensagem: 'O arquivo do PAP deve ter no máximo 5 MB',
      });
    }
  }

  // 5. Validação dos Grupos e seus Horários
  const grupos = rascunho.grupos || rascunho.blocos || rascunho.horarios || [];
  if (!Array.isArray(grupos) || grupos.length === 0) {
    erros.push({
      campo: 'grupos',
      mensagem: 'Informe ao menos um grupo com horário para a reserva',
    });
  } else {
    // Validação de fracionamento da turma (quando fornecida com qtd_alunos)
    // Nota: a tela deve mandar o objeto turma completo com qtd_alunos
    const turmaObj =
      typeof rascunho.turma === 'object' && rascunho.turma !== null ? rascunho.turma : null;
    if (turmaObj && turmaObj.qtd_alunos != null) {
      const qtdTurma = Number(turmaObj.qtd_alunos);
      if (Number.isFinite(qtdTurma) && qtdTurma > 0) {
        const fracionamentoEsperado = fracionar(qtdTurma, area);
        const qtdGruposEsperada = fracionamentoEsperado.length;

        if (grupos.length !== qtdGruposEsperada) {
          const sufixoGrupo = qtdGruposEsperada === 1 ? 'grupo' : 'grupos';
          erros.push({
            campo: 'grupos',
            mensagem: `Sua turma de ${qtdTurma} alunos precisa ser dividida em ${qtdGruposEsperada} ${sufixoGrupo}`,
          });
        }
      }
    }

    const lotacaoPadrao = area?.lotacao_padrao != null ? Number(area.lotacao_padrao) : null;
    if (lotacaoPadrao !== null && Number.isFinite(lotacaoPadrao)) {
      for (const [index, grupo] of grupos.entries()) {
        if (grupo && grupo.qtd_alunos != null) {
          const qtdGrupo = Number(grupo.qtd_alunos);
          if (Number.isFinite(qtdGrupo) && qtdGrupo > lotacaoPadrao) {
            erros.push({
              campo: 'grupos',
              mensagem: `O grupo ${grupo.grupo || index + 1} possui ${qtdGrupo} alunos, excedendo a lotação máxima de ${lotacaoPadrao} alunos da área`,
            });
          }
        }
      }
    }

    const parsedSlots = [];
    const bufferMin = area?.buffer_min != null ? Number(area.buffer_min) : 0;
    const blocoMin = Number(area?.duracao_bloco_min ?? 50);

    for (const [index, grupo] of grupos.entries()) {
      if (!grupo || typeof grupo !== 'object') {
        erros.push({
          campo: `grupos[${index}]`,
          mensagem: `Horário do grupo ${index + 1} inválido`,
        });
        continue;
      }

      // Todos os grupos devem estar na mesma data
      if (grupo.data && dataPrincipal && grupo.data !== dataPrincipal) {
        erros.push({
          campo: 'data',
          mensagem: 'Apenas uma data é permitida por reserva',
        });
      }

      const hInicio = grupo.hora_inicio || grupo.inicio;
      const hFim = grupo.hora_fim || grupo.fim;
      const startMins = timeToMinutes(hInicio);
      const endMins = timeToMinutes(hFim);

      if (startMins === null || endMins === null || endMins <= startMins) {
        erros.push({
          campo: `grupos[${index}]`,
          mensagem: `O horário de término do grupo ${grupo.grupo || index + 1} deve ser posterior ao horário de início`,
        });
        continue;
      }

      // Antecedência mínima para o horário de cada grupo
      if (dataPrincipal && dataPermitida) {
        const resHorario = diaPermitido(`${dataPrincipal} ${hInicio}`, area, agora);
        if (!resHorario.permitido) {
          erros.push({
            campo: 'data',
            mensagem: resHorario.motivo,
          });
        }
      }

      // Duração múltipla de 50 min em Saúde
      if (isHealth) {
        const duracaoMin = endMins - startMins;
        if (duracaoMin % blocoMin !== 0) {
          erros.push({
            campo: `grupos[${index}]`,
            mensagem: `Em laboratórios de Saúde, a duração do grupo deve ser múltipla de ${blocoMin} minutos`,
          });
        }
      }

      // Conflito com blocos ocupados considerando buffer
      if (dataPrincipal) {
        const conflito = temConflito(
          { data: dataPrincipal, inicio: hInicio, fim: hFim },
          ocupados,
          bufferMin,
        );
        if (conflito) {
          erros.push({
            campo: `grupos[${index}]`,
            mensagem: `O horário do grupo ${grupo.grupo || index + 1} (${hInicio} – ${hFim}) conflita com outra reserva existente ou com o intervalo de segurança de ${bufferMin} minutos`,
          });
        }
      }

      parsedSlots.push({
        index,
        grupoNome: grupo.grupo || index + 1,
        startMins,
        endMins,
      });
    }

    // Grupos não podem se sobrepor e precisam de buffer_min de intervalo entre si
    for (let i = 0; i < parsedSlots.length; i += 1) {
      for (let j = i + 1; j < parsedSlots.length; j += 1) {
        const gA = parsedSlots[i];
        const gB = parsedSlots[j];
        if (gA.startMins < gB.endMins && gA.endMins > gB.startMins) {
          erros.push({
            campo: `grupos[${gB.index}]`,
            mensagem: `Os horários informados para os grupos ${gA.grupoNome} e ${gB.grupoNome} não podem se sobrepor`,
          });
        } else if (
          bufferMin > 0 &&
          gA.startMins < gB.endMins + bufferMin &&
          gA.endMins + bufferMin > gB.startMins
        ) {
          erros.push({
            campo: `grupos[${gB.index}]`,
            mensagem: `Os grupos ${gA.grupoNome} e ${gB.grupoNome} precisam de pelo menos ${bufferMin} minutos de intervalo`,
          });
        }
      }
    }
  }

  // 6. Observação opcional até 500 caracteres
  if (
    rascunho.observacao &&
    typeof rascunho.observacao === 'string' &&
    rascunho.observacao.length > 500
  ) {
    erros.push({
      campo: 'observacao',
      mensagem: 'A observação deve ter no máximo 500 caracteres',
    });
  }

  // Deduplicação de mensagens por campo + mensagem
  const errosUnicos = [];
  const vistos = new Set();
  for (const erro of erros) {
    const chave = `${erro.campo}:::${erro.mensagem}`;
    if (!vistos.has(chave)) {
      vistos.add(chave);
      errosUnicos.push(erro);
    }
  }

  return {
    valido: errosUnicos.length === 0,
    erros: errosUnicos,
  };
}
