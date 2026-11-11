import * as laboratorioService from '../services/laboratorioServices.js';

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

export async function createLaboratorio(req, res, next) {
  try {
    const { error, data } = laboratorioService.validateLaboratorio(req.body);

    if (error) {
      return res.status(400).json({ error });
    }

    const laboratorio = await laboratorioService.createLaboratorio(data);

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

  const laboratorios = await laboratorioService.getLaboratorios(filtros);

  return res.status(200).json({
    message: 'Lista de laboratórios retornada com sucesso',
    data: laboratorios,
  });
}

export async function getLaboratorio(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const laboratorio = await laboratorioService.getLaboratorioById(id);

  // Mesma regra da listagem: para o Docente, um laboratório inativo não existe.
  const oculto =
    laboratorio && !laboratorio.ativo && !laboratorioService.podeVerInativos(req.user.perfil);

  if (!laboratorio || oculto) {
    return res.status(404).json({ error: 'Laboratório não encontrado' });
  }

  return res.status(200).json({
    message: 'Laboratório encontrado com sucesso',
    data: laboratorio,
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

    const existing = await laboratorioService.getLaboratorioById(id);

    if (!existing) {
      return res.status(404).json({ error: 'Laboratório não encontrado' });
    }

    const trocaDeArea = laboratorioService.validateTrocaDeArea(existing, data.area_id);

    if (trocaDeArea.error) {
      return res.status(400).json({ error: trocaDeArea.error });
    }

    const laboratorio = await laboratorioService.updateLaboratorio(id, data);

    return res.status(200).json({
      message: 'Laboratório atualizado com sucesso',
      data: laboratorio,
    });
  } catch (error) {
    return respondWithConstraintError(res, error) ?? next(error);
  }
}

// Permissão (COORDENACAO) é checada pelo roleMiddleware na rota
export async function deleteLaboratorio(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const deactivated = await laboratorioService.deactivateLaboratorio(id);

  if (!deactivated) {
    return res.status(404).json({ error: 'Laboratório não encontrado ou já desativado' });
  }

  return res.status(200).json({ message: 'Laboratório desativado com sucesso' });
}

// Permissão (COORDENACAO) é checada pelo roleMiddleware na rota.
// Volta o laboratório para a lista de reserváveis; é o caminho para "recriar" um laboratório
// desativado, já que UNIQUE(area_id, nome) impede cadastrar outro com o mesmo nome.
export async function reactivateLaboratorio(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const laboratorio = await laboratorioService.reactivateLaboratorio(id);

  if (!laboratorio) {
    return res.status(404).json({ error: 'Laboratório não encontrado ou já ativo' });
  }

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
  if (mes && !/^\d{4}-\d{2}$/.test(mes)) {
    return res.status(400).json({ error: 'mes deve estar no formato AAAA-MM' });
  }
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return res.status(400).json({ error: 'data deve estar no formato AAAA-MM-DD' });
  }
  const disponibilidade = await laboratorioService.getDisponibilidade(id, { mes, data });
  if (data) return res.status(200).json({ data: disponibilidade });

  const dias = [];
  const cursor = new Date(`${mes}-01T00:00:00`);
  while (cursor.getMonth() + 1 === Number(mes.slice(5, 7))) {
    const iso = cursor.toISOString().slice(0, 10);
    const blocos = disponibilidade.filter((block) => String(block.data).slice(0, 10) === iso);
    const classify = (inicio, fim) => {
      const total = (fim - inicio) * 60;
      const occupied = blocos.reduce((sum, block) => {
        const start =
          Number(String(block.hora_inicio).slice(0, 2)) * 60 +
          Number(String(block.hora_inicio).slice(3, 5));
        const end =
          Number(String(block.hora_fim).slice(0, 2)) * 60 +
          Number(String(block.hora_fim).slice(3, 5));
        return sum + Math.max(0, Math.min(end, fim) - Math.max(start, inicio));
      }, 0);
      return occupied >= total ? 'OCUPADO' : occupied > total / 2 ? 'QUASE_OCUPADO' : 'LIVRE';
    };
    dias.push({
      data: iso,
      turnos: {
        MANHA: classify(450, 760),
        TARDE: classify(780, 1040),
        NOITE: classify(1110, 1320),
      },
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return res.status(200).json({ data: dias });
}
