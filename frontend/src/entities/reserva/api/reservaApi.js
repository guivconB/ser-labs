import { ApiError, get, getBlob, patch, post } from '@/shared/api';

function erroDeEnvio(mensagem) {
  return new ApiError(mensagem, 400);
}

function nomeDoArquivoPap(pap) {
  if (pap instanceof File) return pap.name;
  if (pap?.arquivo instanceof File) return pap.arquivo.name;
  return pap?.name || null;
}

/**
 * Monta o corpo do POST /api/reservations (W10), enviando todos os grupos explícitos
 * e utilizando FormData com o arquivo da PAP quando for Saúde e houver anexo.
 */
export function montarPayloadBackend(dadosReserva, horarios) {
  const { turma, laboratorio, area } = dadosReserva;
  const laboratorioId = dadosReserva.laboratorio_id ?? laboratorio?.id;

  if (!turma || !laboratorioId || !area) {
    throw erroDeEnvio('Dados da turma, do laboratório ou da área ausentes no pedido.');
  }
  if (!horarios || horarios.length === 0) {
    throw erroDeEnvio('Informe ao menos um horário para a reserva.');
  }

  const ehSaude = area?.codigo === 'SAUDE' || laboratorio?.area_codigo === 'SAUDE';
  const papArquivo =
    dadosReserva.pap instanceof File
      ? dadosReserva.pap
      : dadosReserva.pap?.arquivo instanceof File
        ? dadosReserva.pap.arquivo
        : null;

  if (ehSaude && papArquivo) {
    if (papArquivo.size > 5 * 1024 * 1024) {
      throw erroDeEnvio('Arquivo do PAP não pode exceder 5 MB.');
    }
  }

  const nomeArquivo = papArquivo?.name || nomeDoArquivoPap(dadosReserva.pap);
  const codigoPap = (dadosReserva.pap_codigo || nomeArquivo?.replace(/\.[^/.]+$/, '') || '')
    .trim()
    .slice(0, 30);

  const totalAlunos = Number(turma.qtd_alunos ?? 0);
  const horariosCompletos = horarios.map((h, idx) => {
    const grupo = h.grupo != null ? Number(h.grupo) : idx + 1;
    let qtdAlunos = h.qtd_alunos;
    if (qtdAlunos === undefined || qtdAlunos === null) {
      if (horarios.length === 1) {
        qtdAlunos = totalAlunos;
      } else {
        const base = Math.floor(totalAlunos / horarios.length);
        const resto = totalAlunos % horarios.length;
        qtdAlunos = idx === 0 ? base + resto : base;
      }
    }
    return {
      data: h.data ?? dadosReserva.data,
      hora_inicio: h.hora_inicio,
      hora_fim: h.hora_fim,
      grupo,
      qtd_alunos: Number(qtdAlunos),
    };
  });

  const turmaId = dadosReserva.turma_id ?? turma?.id ?? null;
  const turmaNome =
    typeof turma?.turma === 'string' && turma.turma.trim()
      ? turma.turma.trim()
      : typeof turma?.codigo === 'string' && turma.codigo.trim()
        ? turma.codigo.trim()
        : null;

  if (ehSaude && papArquivo) {
    const formData = new FormData();
    formData.append('laboratorio_id', String(laboratorioId));
    if (turmaId != null) formData.append('turma_id', String(turmaId));
    if (turmaNome) formData.append('turma', turmaNome);
    if (turma.curso) formData.append('curso', turma.curso);
    if (turma.disciplina) formData.append('disciplina', turma.disciplina);
    formData.append('qtd_alunos', String(totalAlunos));
    if (dadosReserva.observacao) formData.append('observacao', dadosReserva.observacao);
    if (codigoPap) formData.append('pap_codigo', codigoPap);
    formData.append('pap_arquivo', papArquivo);
    formData.append('horarios', JSON.stringify(horariosCompletos));
    return formData;
  }

  return {
    laboratorio_id: laboratorioId,
    ...(turmaId != null ? { turma_id: turmaId } : {}),
    ...(turmaNome ? { turma: turmaNome } : {}),
    curso: turma.curso ?? null,
    disciplina: turma.disciplina ?? null,
    qtd_alunos: totalAlunos || null,
    observacao: dadosReserva.observacao || null,
    pap: ehSaude && codigoPap ? { codigo: codigoPap } : null,
    horarios: horariosCompletos,
  };
}

export function adaptarReservaMine(item) {
  return {
    ...item,
    bloco_id: item.bloco_id ?? item.id,
    situacao_aula: item.situacao_aula || 'NAO_INICIADA',
    iniciado_em: item.iniciado_em ?? null,
    encerrado_em: item.encerrado_em ?? null,
    data: item.data ? String(item.data).slice(0, 10) : item.data,
    laboratorio: {
      id: item.laboratorio_id,
      nome: item.laboratorio_nome,
      area_id: item.area_id,
      area_codigo: item.area,
    },
    disciplina: item.disciplina || '—',
    curso: item.curso || '—',
    periodo_turma: item.periodo_turma || item.curso || '—',
    pap_codigo: item.pap_codigo || item.pap?.codigo || null,
  };
}

export function adaptarReservaListagem(item) {
  const areaCodigo = item.area || item.area_codigo;
  const primeiroHorario = item.horarios?.[0] || {};
  const ultimoHorario = item.horarios?.[item.horarios?.length - 1] || primeiroHorario;
  return {
    ...item,
    area_codigo: areaCodigo,
    laboratorio: {
      id: item.laboratorio_id,
      nome: item.laboratorio_nome,
      area_codigo: areaCodigo,
      area_id: item.area_id,
    },
    data: item.data || primeiroHorario.data,
    hora_inicio: item.hora_inicio || primeiroHorario.hora_inicio,
    hora_fim: item.hora_fim || ultimoHorario.hora_fim,
    periodo_turma: item.periodo_turma || item.turma || null,
    pap_codigo: item.pap?.codigo || item.pap_codigo || null,
  };
}

// GET /api/reservations/mine?periodo=proximas
export async function getMinhasReservas() {
  const response = await get('/api/reservations/mine?periodo=proximas');
  const list = response?.data ?? response ?? [];
  return list.map(adaptarReservaMine);
}

// GET /api/reservations/mine?periodo=historico
export async function getHistorico() {
  const response = await get('/api/reservations/mine?periodo=historico');
  const list = response?.data ?? response ?? [];
  return list.map(adaptarReservaMine);
}

// GET /api/reservations?status=&area=&laboratorio_id=&data=
export async function getReservas(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.status && filtros.status !== 'TODAS') {
    params.set('status', filtros.status);
  }
  if (filtros.area && filtros.area !== 'TODAS') {
    params.set('area', filtros.area);
  }
  if (filtros.laboratorio_id) {
    params.set('laboratorio_id', String(filtros.laboratorio_id));
  }
  if (filtros.data) {
    params.set('data', filtros.data);
  }

  const queryStr = params.toString() ? `?${params.toString()}` : '';
  const response = await get(`/api/reservations${queryStr}`);
  const list = response?.data ?? response ?? [];
  return list.map(adaptarReservaListagem);
}

// GET /api/reservations?status=PENDENTE (retrocompatibilidade)
export async function getReservasPendentes(filtros = {}) {
  return getReservas({ ...filtros, status: filtros?.status || 'PENDENTE' });
}

// GET /api/reservations/:id/pap
export async function downloadPap(id, nomeArquivo = 'pap.pdf') {
  const blob = await getBlob(`/api/reservations/${id}/pap`);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  link.style.display = 'none';
  document.body.appendChild(link);
  if (typeof window !== 'undefined' && window.navigator?.userAgent?.includes('jsdom')) {
    link.addEventListener('click', (e) => e.preventDefault());
  }
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

// GET /api/reservations/:id
export async function getReserva(id) {
  const response = await get(`/api/reservations/${id}`);
  const reserva = response?.data ?? response;
  return {
    ...reserva,
    laboratorio: {
      id: reserva.laboratorio_id,
      nome: reserva.laboratorio_nome,
      area_codigo: reserva.area,
    },
  };
}

// GET /api/reservations/codigo/:codigo
export async function getReservaPorCodigo(codigo) {
  const codigoLimpo = typeof codigo === 'string' ? codigo.trim() : '';
  if (!codigoLimpo) {
    throw new ApiError('Informe o código da reserva.', 400);
  }
  const response = await get(`/api/reservations/codigo/${encodeURIComponent(codigoLimpo)}`);
  const reserva = response?.data ?? response;
  return adaptarReservaListagem(reserva);
}

// PATCH /api/reservations/:id/approve
export async function aprovarReserva(id, justificativa = null) {
  return await patch(`/api/reservations/${id}/approve`, {
    justificativa: justificativa || undefined,
  });
}

// PATCH /api/reservations/:id/reject
export async function rejeitarReserva(id, justificativa) {
  return await patch(`/api/reservations/${id}/reject`, {
    justificativa,
  });
}

// PATCH /api/reservations/:id/cancel
export async function cancelarReserva(id) {
  return await patch(`/api/reservations/${id}/cancel`);
}

// POST /api/reserva-blocos/:id/inicio
export async function iniciarAula(id) {
  const response = await post(`/api/reserva-blocos/${id}/inicio`);
  return response?.data ?? response;
}

// POST /api/reserva-blocos/:id/fim
export async function finalizarAula(id) {
  const response = await post(`/api/reserva-blocos/${id}/fim`);
  return response?.data ?? response;
}

// POST /api/feedbacks
export async function enviarFeedback({ reservaBlocoId, reservaId, nota, comentario = null }) {
  if (!nota || Number(nota) < 1 || Number(nota) > 5) {
    throw new ApiError('A nota de avaliação deve ser entre 1 e 5.', 400);
  }
  const blocoId = reservaBlocoId ?? reservaId;
  const payload = {
    reserva_bloco_id: Number(blocoId),
    nota: Number(nota),
    comentario: comentario?.trim() || null,
  };
  const response = await post('/api/feedbacks', payload);
  return response?.data ?? response;
}

// POST /api/reservations
export async function criarReserva(dadosReserva) {
  if (!dadosReserva || typeof dadosReserva !== 'object') {
    throw new ApiError('Dados da reserva não fornecidos', 400);
  }

  const horarios = Array.isArray(dadosReserva.horarios)
    ? dadosReserva.horarios
    : Array.isArray(dadosReserva.grupos)
      ? dadosReserva.grupos
      : [];

  const payload = montarPayloadBackend(dadosReserva, horarios);
  const response = await post('/api/reservations', payload);
  return response?.data ?? response;
}
