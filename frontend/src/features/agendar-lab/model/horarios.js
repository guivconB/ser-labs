import { minutesToTime, temConflito, timeToMinutes } from '@/entities/reserva';

export const LIMITES_TURNOS = Object.freeze({
  MANHA: { inicio: '07:30', fim: '12:40' },
  TARDE: { inicio: '13:00', fim: '17:20' },
  NOITE: { inicio: '18:30', fim: '22:00' },
});

/**
 * Retorna os horários válidos de início e término para um turno ou para o dia todo.
 *
 * Em Saúde: blocos de 50 min colados a partir do início do turno.
 * Sobras menores que 50 min no final do turno são descartadas:
 * - Manhã: 07:30–12:30 (sobra de 10 min até 12:40 descartada)
 * - Tarde: 13:00–17:10 (sobra de 10 min até 17:20 descartada)
 * - Noite: 18:30–21:50 (sobra de 10 min até 22:00 descartada)
 *
 * Em TI: passo de 5 min dentro do turno.
 */
export function horariosDoDia(area, turnoAlvo = null) {
  const isSaude = area?.codigo === 'SAUDE';
  const blocoMin = isSaude ? Number(area?.duracao_bloco_min ?? 50) : 5;

  const turnosParaProcessar = turnoAlvo ? [turnoAlvo.toUpperCase()] : ['MANHA', 'TARDE', 'NOITE'];

  const mapaTurnos = {};

  for (const t of turnosParaProcessar) {
    const limites = LIMITES_TURNOS[t];
    if (!limites) continue;

    const tStartMins = timeToMinutes(limites.inicio);
    const tEndMins = timeToMinutes(limites.fim);

    const inicosSet = new Set();
    const finsSet = new Set();

    if (isSaude) {
      // Blocos de 50 min colados
      let cursor = tStartMins;
      while (cursor + blocoMin <= tEndMins) {
        inicosSet.add(minutesToTime(cursor));
        finsSet.add(minutesToTime(cursor + blocoMin));
        cursor += blocoMin;
      }
    } else {
      // TI: passo de 5 minutos
      for (let m = tStartMins; m < tEndMins; m += 5) {
        inicosSet.add(minutesToTime(m));
      }
      for (let m = tStartMins + 5; m <= tEndMins; m += 5) {
        finsSet.add(minutesToTime(m));
      }
    }

    mapaTurnos[t] = {
      inicio: Array.from(inicosSet).sort(),
      fim: Array.from(finsSet).sort(),
    };
  }

  if (turnoAlvo && mapaTurnos[turnoAlvo.toUpperCase()]) {
    return mapaTurnos[turnoAlvo.toUpperCase()];
  }

  // Agrega todos os turnos
  const todosInicios = Array.from(
    new Set(Object.values(mapaTurnos).flatMap((t) => t.inicio)),
  ).sort();
  const todosFins = Array.from(new Set(Object.values(mapaTurnos).flatMap((t) => t.fim))).sort();

  return {
    inicio: todosInicios,
    fim: todosFins,
    porTurno: mapaTurnos,
  };
}

/**
 * Filtra opções de início e fim para um grupo específico, removendo intervalos que geram
 * conflito com blocos ocupados existentes ou com os horários dos outros grupos da mesma turma
 * (considerando o buffer de 5 minutos).
 */
export function opcoesDoGrupo(
  area,
  ocupados = [],
  outrosGrupos = [],
  grupoAtual = null,
  turnoAlvo = null,
) {
  const base = horariosDoDia(area, turnoAlvo);
  const isSaude = area?.codigo === 'SAUDE';
  const blocoMin = isSaude ? Number(area?.duracao_bloco_min ?? 50) : 5;
  const bufferMin = Number(area?.buffer_min ?? 5);

  const turnoChave = turnoAlvo ? turnoAlvo.toUpperCase() : null;
  const limitesTurno = turnoChave ? LIMITES_TURNOS[turnoChave] : null;
  const turnoMinInicio = limitesTurno ? timeToMinutes(limitesTurno.inicio) : 0;
  const turnoMaxFim = limitesTurno ? timeToMinutes(limitesTurno.fim) : 23 * 60 + 59;

  const outrosIntervalos = (outrosGrupos || [])
    .filter((g) => g && g !== grupoAtual && g.hora_inicio && g.hora_fim)
    .map((g) => ({
      hora_inicio: g.hora_inicio,
      hora_fim: g.hora_fim,
    }));

  const todosOcupados = [...(ocupados || []), ...outrosIntervalos];

  const candidatosInicio = [...base.inicio];
  if (grupoAtual?.hora_inicio && !candidatosInicio.includes(grupoAtual.hora_inicio)) {
    const atualStartMins = timeToMinutes(grupoAtual.hora_inicio);
    if (
      atualStartMins !== null &&
      atualStartMins >= turnoMinInicio &&
      atualStartMins < turnoMaxFim
    ) {
      candidatosInicio.push(grupoAtual.hora_inicio);
      candidatosInicio.sort();
    }
  }

  const finsPorInicio = {};
  const iniciosValidos = [];
  const finsSet = new Set();

  for (const inicioStr of candidatosInicio) {
    const startMins = timeToMinutes(inicioStr);
    if (startMins === null) continue;

    let candidatosFim;
    if (isSaude && !base.inicio.includes(inicioStr)) {
      // Início sugerido com buffer (ex.: 14:45 após 14:40): gera fins múltiplos de blocoMin dentro do turno
      candidatosFim = [];
      for (let m = startMins + blocoMin; m <= turnoMaxFim; m += blocoMin) {
        candidatosFim.push(minutesToTime(m));
      }
    } else {
      candidatosFim = base.fim.filter((fimStr) => {
        const endMins = timeToMinutes(fimStr);
        if (endMins === null || endMins <= startMins) return false;
        if (isSaude && (endMins - startMins) % blocoMin !== 0) return false;
        return true;
      });
    }

    const finsValidosInicio = candidatosFim.filter(
      (fimStr) =>
        !temConflito({ hora_inicio: inicioStr, hora_fim: fimStr }, todosOcupados, bufferMin),
    );

    if (finsValidosInicio.length > 0) {
      finsPorInicio[inicioStr] = finsValidosInicio;
      iniciosValidos.push(inicioStr);
      for (const fimStr of finsValidosInicio) {
        finsSet.add(fimStr);
      }
    }
  }

  return {
    inicio: iniciosValidos,
    fim: Array.from(finsSet).sort(),
    finsPorInicio,
  };
}

/**
 * Sugere horários em sequência para grupos subsequentes que não foram alterados manualmente (manual !== true).
 * Mantém a mesma duração do grupo anterior e insere 5 min de buffer técnico entre eles.
 */
export function sugerirSequencia(grupos = [], area, turno = 'TARDE', ocupados = []) {
  if (!Array.isArray(grupos) || grupos.length <= 1) {
    return grupos;
  }

  const primeiro = grupos[0];
  if (!primeiro?.hora_inicio || !primeiro?.hora_fim) {
    return grupos;
  }

  const startMins0 = timeToMinutes(primeiro.hora_inicio);
  const endMins0 = timeToMinutes(primeiro.hora_fim);
  if (startMins0 === null || endMins0 === null || endMins0 <= startMins0) {
    return grupos;
  }

  const duracao = endMins0 - startMins0;
  const bufferMin = Number(area?.buffer_min ?? 5);
  const limitesTurno = LIMITES_TURNOS[turno?.toUpperCase()] || LIMITES_TURNOS.TARDE;
  const fimTurnoMins = timeToMinutes(limitesTurno.fim);

  const novosGrupos = [primeiro];

  for (let i = 1; i < grupos.length; i += 1) {
    const atual = grupos[i];
    if (atual.manual === true && atual.hora_inicio && atual.hora_fim) {
      novosGrupos.push(atual);
      continue;
    }

    const anterior = novosGrupos[i - 1];
    const fimAnteriorMins = timeToMinutes(anterior.hora_fim);

    if (fimAnteriorMins === null) {
      novosGrupos.push(atual);
      continue;
    }

    const proxInicioMins = fimAnteriorMins + bufferMin;
    const proxFimMins = proxInicioMins + duracao;

    // Se ainda couber no turno e não conflitar com ocupados
    if (proxFimMins <= fimTurnoMins) {
      const hInicio = minutesToTime(proxInicioMins);
      const hFim = minutesToTime(proxFimMins);

      const conflita = temConflito({ hora_inicio: hInicio, hora_fim: hFim }, ocupados, bufferMin);

      if (!conflita) {
        novosGrupos.push({
          ...atual,
          hora_inicio: hInicio,
          hora_fim: hFim,
          manual: false,
        });
        continue;
      }
    }

    // Se não couber ou conflitar, mantém o grupo com horário anterior ou vazio
    novosGrupos.push({
      ...atual,
      hora_inicio: atual.hora_inicio || null,
      hora_fim: atual.hora_fim || null,
      manual: Boolean(atual.manual),
    });
  }

  return novosGrupos;
}
