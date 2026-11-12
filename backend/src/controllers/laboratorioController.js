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
