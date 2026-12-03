import { fromFormatInTimezone } from '../config/timezone.js';
import * as laboratorioService from '../services/laboratorioServices.js';
import { buildAuditDiff, recordAuditLog } from '../services/auditLogService.js';

// Erros de constraint do MySQL que viram respostas de cliente (4xx)
function respondWithConstraintError(res, error) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Já existe um laboratório com este nome nesta área' });
  }

  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ error: 'Área não encontrada' });
  }

  return null;
}

function parseId(req, res) {
  const id = Number(req.params.id);

  if (!laboratorioService.isValidId(id)) {
    res.status(400).json({ error: 'ID do laboratório inválido' });
    return null;
  }

  return id;
}

function getScopedUnidadeId(req) {
  const unidadeId = req?.unidadeId ?? req?.user?.unidade_id;
  const parsed = Number(unidadeId);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export async function createLaboratorio(req, res, next) {
  try {
    const { error, data } = laboratorioService.validateLaboratorio(req.body);

    if (error) {
      return res.status(400).json({ error });
    }

    const unidadeId = getScopedUnidadeId(req);
    const payload = unidadeId !== undefined ? { ...data, unidade_id: unidadeId } : data;
    const laboratorio = await laboratorioService.createLaboratorio(payload);

    await recordAuditLog({
      unidadeId,
      usuarioId: Number(req.user?.id) || null,
      acao: 'CREATE_LABORATORIO',
      entidade: 'laboratorios',
      entidadeId: laboratorio?.id ?? null,
      detalhes: {
        area_id: laboratorio?.area_id ?? data.area_id,
        capacidade: laboratorio?.capacidade ?? data.capacidade,
        ativo: Boolean(laboratorio?.ativo ?? true),
      },
    });

    return res.status(201).json({
      message: 'Laboratório criado com sucesso',
      data: laboratorio,
    });
  } catch (error) {
    return respondWithConstraintError(res, error) ?? next(error);
  }
}

export async function listLaboratorios(req, res) {
  const { error, filtros } = laboratorioService.parseFiltros(req.query);

  if (error) {
    return res.status(400).json({ error });
  }

  if (filtros.ativo !== true && !laboratorioService.podeVerInativos(req.user.perfil)) {
    return res.status(403).json({
      error: 'Somente Técnico e Coordenação podem listar laboratórios inativos',
    });
  }

  const unidadeId = getScopedUnidadeId(req);
  if (unidadeId !== undefined) {
    filtros.unidade_id = unidadeId;
  }

  const laboratorios = await laboratorioService.getLaboratorios(filtros);

  return res.status(200).json({
    message: 'Lista de laboratórios retornada com sucesso',
    data: laboratorios,
  });
}

export async function getLaboratorio(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const unidadeId = getScopedUnidadeId(req);
  const laboratorio =
    unidadeId !== undefined
      ? await laboratorioService.getLaboratorioById(id, unidadeId)
      : await laboratorioService.getLaboratorioById(id);

  const wrongTenant =
    laboratorio &&
    laboratorio.unidade_id != null &&
    req.unidadeId != null &&
    Number(laboratorio.unidade_id) !== Number(req.unidadeId);

  // Mesma regra da listagem: para o Docente, um laboratório inativo não existe.
  const oculto =
    laboratorio && !laboratorio.ativo && !laboratorioService.podeVerInativos(req.user.perfil);

  if (!laboratorio || wrongTenant || oculto) {
    return res.status(404).json({ error: 'Laboratório não encontrado' });
  }

  // Só o detalhe traz os equipamentos; as respostas de listagem, cadastro e edição não.
  const equipamentos = await laboratorioService.getEquipamentosDoLaboratorio(id);

  return res.status(200).json({
    message: 'Laboratório encontrado com sucesso',
    data: { ...laboratorio, equipamentos },
  });
}

export async function updateLaboratorio(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    const { error, data } = laboratorioService.validateLaboratorio(req.body, {
      exigeArea: false,
    });

    if (error) {
      return res.status(400).json({ error });
    }

    const unidadeId = getScopedUnidadeId(req);
    const existing =
      unidadeId !== undefined
        ? await laboratorioService.getLaboratorioById(id, unidadeId)
        : await laboratorioService.getLaboratorioById(id);

    const wrongTenant =
      existing &&
      existing.unidade_id != null &&
      req.unidadeId != null &&
      Number(existing.unidade_id) !== Number(req.unidadeId);

    if (!existing || wrongTenant) {
      return res.status(404).json({ error: 'Laboratório não encontrado' });
    }

    const trocaDeArea = laboratorioService.validateTrocaDeArea(existing, data.area_id);

    if (trocaDeArea.error) {
      return res.status(400).json({ error: trocaDeArea.error });
    }

    const laboratorio = await laboratorioService.updateLaboratorio(id, data);

    await recordAuditLog({
      unidadeId,
      usuarioId: Number(req.user?.id) || null,
      acao: 'UPDATE_LABORATORIO',
      entidade: 'laboratorios',
      entidadeId: id,
      detalhes: buildAuditDiff(existing, laboratorio, {
        campos: ['nome', 'area_id', 'capacidade', 'localizacao', 'descricao', 'ativo'],
        camposComValor: ['area_id', 'capacidade', 'ativo'],
      }),
    });

    return res.status(200).json({
      message: 'Laboratório atualizado com sucesso',
      data: laboratorio,
    });
  } catch (error) {
    return respondWithConstraintError(res, error) ?? next(error);
  }
}

export async function uploadFoto(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    if (!req.file) {
      return res.status(400).json({ error: 'Selecione uma imagem (JPG, PNG ou WEBP).' });
    }

    const unidadeId = getScopedUnidadeId(req);
    const existing =
      unidadeId !== undefined
        ? await laboratorioService.getLaboratorioById(id, unidadeId)
        : await laboratorioService.getLaboratorioById(id);
    if (
      !existing ||
      (existing.unidade_id != null &&
        req.unidadeId != null &&
        Number(existing.unidade_id) !== Number(req.unidadeId))
    ) {
      return res.status(404).json({ error: 'Laboratório não encontrado' });
    }

    const laboratorio = await laboratorioService.uploadFotoLaboratorio(id, req.file);
    return res.status(200).json({
      message: 'Foto do laboratório atualizada com sucesso',
      data: laboratorio,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getFoto(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    const foto = await laboratorioService.getFotoLaboratorio(id);
    if (!foto?.foto_blob) {
      return res.status(404).json({ error: 'Foto não encontrada' });
    }

    res.set('Content-Type', foto.foto_mime || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=3600');
    res.set('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(foto.foto_blob);
  } catch (error) {
    return next(error);
  }
}

export async function deleteFoto(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    const unidadeId = getScopedUnidadeId(req);
    const existing =
      unidadeId !== undefined
        ? await laboratorioService.getLaboratorioById(id, unidadeId)
        : await laboratorioService.getLaboratorioById(id);
    if (
      !existing ||
      (existing.unidade_id != null &&
        req.unidadeId != null &&
        Number(existing.unidade_id) !== Number(req.unidadeId))
    ) {
      return res.status(404).json({ error: 'Laboratório não encontrado' });
    }

    const laboratorio = await laboratorioService.removerFotoLaboratorio(id);
    return res.status(200).json({
      message: 'Foto do laboratório removida com sucesso',
      data: laboratorio,
    });
  } catch (error) {
    return next(error);
  }
}

// Permissão (COORDENACAO) é checada pelo roleMiddleware na rota
export async function deleteLaboratorio(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const unidadeId = getScopedUnidadeId(req);
  const deactivated =
    unidadeId !== undefined
      ? await laboratorioService.deactivateLaboratorio(id, unidadeId)
      : await laboratorioService.deactivateLaboratorio(id);

  if (!deactivated) {
    return res.status(404).json({ error: 'Laboratório não encontrado ou já desativado' });
  }

  await recordAuditLog({
    unidadeId,
    usuarioId: Number(req.user?.id) || null,
    acao: 'DEACTIVATE_LABORATORIO',
    entidade: 'laboratorios',
    entidadeId: id,
    detalhes: { alteracoes: { ativo: { antes: true, depois: false } } },
  });

  return res.status(200).json({ message: 'Laboratório desativado com sucesso' });
}

// Permissão (COORDENACAO) é checada pelo roleMiddleware na rota.
// Volta o laboratório para a lista de reserváveis; é o caminho para "recriar" um laboratório
// desativado, já que UNIQUE(unidade_id, area_id, nome) impede cadastrar outro com o mesmo nome.
export async function reactivateLaboratorio(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const unidadeId = getScopedUnidadeId(req);
  const laboratorio =
    unidadeId !== undefined
      ? await laboratorioService.reactivateLaboratorio(id, unidadeId)
      : await laboratorioService.reactivateLaboratorio(id);

  if (!laboratorio) {
    return res.status(404).json({ error: 'Laboratório não encontrado ou já ativo' });
  }

  await recordAuditLog({
    unidadeId,
    usuarioId: Number(req.user?.id) || null,
    acao: 'REACTIVATE_LABORATORIO',
    entidade: 'laboratorios',
    entidadeId: id,
    detalhes: { alteracoes: { ativo: { antes: false, depois: true } } },
  });

  return res.status(200).json({
    message: 'Laboratório reativado com sucesso',
    data: laboratorio,
  });
}

export async function getDisponibilidade(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;
  const { mes, data } = req.query;
  if ((mes && data) || (!mes && !data)) {
    return res.status(400).json({ error: 'Informe mes ou data' });
  }
  const mesValido =
    mes && /^\d{4}-\d{2}$/.test(mes) && fromFormatInTimezone(mes, 'yyyy-MM', req).isValid;
  const dataValida =
    data &&
    /^\d{4}-\d{2}-\d{2}$/.test(data) &&
    fromFormatInTimezone(data, 'yyyy-MM-dd', req).isValid;
  if (mes && !mesValido) {
    return res.status(400).json({ error: 'mes deve estar no formato AAAA-MM' });
  }
  if (data && !dataValida) {
    return res.status(400).json({ error: 'data deve estar no formato AAAA-MM-DD' });
  }
  const unidadeId = getScopedUnidadeId(req);
  const disponibilidade =
    unidadeId !== undefined
      ? await laboratorioService.getDisponibilidade(id, { mes, data }, unidadeId)
      : await laboratorioService.getDisponibilidade(id, { mes, data });
  if (!disponibilidade) return res.status(404).json({ error: 'Laboratório não encontrado' });
  if (data) return res.status(200).json({ data: disponibilidade });
  const regras = await laboratorioService.getRegrasDisponibilidade(id);

  const dias = [];
  const inicioMes = fromFormatInTimezone(mes, 'yyyy-MM', req).startOf('month');
  const turnos = {
    MANHA: { inicio: '07:30', fim: '12:40' },
    TARDE: { inicio: '13:00', fim: '17:20' },
    NOITE: { inicio: '18:30', fim: '22:00' },
  };
  const timeToMinutes = (value) => {
    const [hours, minutes] = String(value).slice(0, 5).split(':').map(Number);
    return hours * 60 + minutes;
  };
  const classificar = (
    blocos,
    faixa,
    duracaoBloco = Number(regras?.duracao_bloco_min) || 50,
    buffer = Number(regras?.buffer_min) || 5,
  ) => {
    const start = timeToMinutes(faixa.inicio);
    const end = timeToMinutes(faixa.fim);
    const intervals = blocos
      .map((block) => [
        Math.max(start, timeToMinutes(block.hora_inicio)),
        Math.min(end, timeToMinutes(block.hora_fim)),
      ])
      .filter(([from, to]) => to > from)
      .sort((left, right) => left[0] - right[0]);
    if (intervals.length === 0) return 'LIVRE';
    const merged = [intervals[0]];
    for (const interval of intervals.slice(1)) {
      const last = merged[merged.length - 1];
      if (interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
      else merged.push(interval);
    }
    const occupied = merged.reduce((sum, [from, to]) => sum + to - from, 0);
    const fits = merged.some(
      ([from, to], index) =>
        (index === 0 && from - start >= duracaoBloco + buffer) ||
        (index > 0 && from - merged[index - 1][1] >= duracaoBloco + 2 * buffer) ||
        (index === merged.length - 1 && end - to >= duracaoBloco + buffer),
    );
    if (!fits) return 'OCUPADO';
    return occupied / (end - start) > 0.5 ? 'QUASE_OCUPADO' : 'LIVRE';
  };
  for (let index = 0; index < inicioMes.daysInMonth; index += 1) {
    const iso = inicioMes.plus({ days: index }).toFormat('yyyy-MM-dd');
    const blocos = disponibilidade.filter((block) => block.data === iso);
    dias.push({
      data: iso,
      turnos: {
        MANHA: classificar(blocos, turnos.MANHA),
        TARDE: classificar(blocos, turnos.TARDE),
        NOITE: classificar(blocos, turnos.NOITE),
      },
    });
  }
  return res.status(200).json({ data: dias });
}

export async function getStatusAoVivo(req, res) {
  const unidadeId = getScopedUnidadeId(req);
  const status =
    unidadeId !== undefined
      ? await laboratorioService.getStatusAoVivo(unidadeId)
      : await laboratorioService.getStatusAoVivo();
  return res.status(200).json({ data: status });
}

export async function getDashboard(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const { error, periodo } = laboratorioService.parsePeriodoDashboard(req.query.periodo);
  if (error) {
    return res.status(400).json({ error });
  }

  const unidadeId = getScopedUnidadeId(req);
  const dashboard =
    unidadeId !== undefined || req.user?.timezone
      ? await laboratorioService.getDashboardLaboratorio(id, periodo, null, {
          unidadeId,
          timezone: req.user?.timezone,
        })
      : await laboratorioService.getDashboardLaboratorio(id, periodo);
  if (!dashboard) {
    return res.status(404).json({ error: 'Laboratório não encontrado' });
  }

  return res.status(200).json(dashboard);
}
