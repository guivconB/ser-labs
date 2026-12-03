import * as instituicaoService from '../services/instituicaoServices.js';
import { buildAuditDiff, recordAuditLog } from '../services/auditLogService.js';

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!instituicaoService.isValidInstituicaoId(id)) {
    res.status(400).json({ error: 'ID da instituição inválido' });
    return null;
  }
  return id;
}

function respondWithConstraintError(res, error) {
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'Já existe uma instituição com este código ou CNPJ' });
  }
  return null;
}

export async function listInstituicoes(req, res) {
  const { ativo } = req.query ?? {};
  const filtros = {};
  if (ativo !== undefined) {
    if (ativo === 'true') filtros.ativo = true;
    else if (ativo === 'false') filtros.ativo = false;
    else if (ativo !== 'todos') {
      return res.status(400).json({ error: 'ativo deve ser true, false ou todos' });
    }
  }

  const instituicoes = await instituicaoService.getInstituicoes(filtros);
  return res.status(200).json({
    message: 'Lista de instituições retornada com sucesso',
    data: instituicoes,
  });
}

export async function getInstituicao(req, res) {
  const id = parseId(req, res);
  if (id === null) return res;

  const instituicao = await instituicaoService.getInstituicaoById(id);
  if (!instituicao) {
    return res.status(404).json({ error: 'Instituição não encontrada' });
  }

  return res.status(200).json({
    message: 'Instituição encontrada com sucesso',
    data: instituicao,
  });
}

export async function createInstituicao(req, res, next) {
  try {
    const { error, data } = instituicaoService.validateInstituicao(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const instituicao = await instituicaoService.createInstituicao(data);

    await recordAuditLog({
      unidadeId: req.unidadeId ?? req.user?.unidade_id ?? null,
      usuarioId: Number(req.user?.id) || null,
      acao: 'CREATE_INSTITUICAO',
      entidade: 'instituicoes',
      entidadeId: instituicao?.id ?? null,
      detalhes: {
        codigo: instituicao?.codigo ?? data.codigo,
        ativo: Boolean(instituicao?.ativo ?? true),
      },
    });

    return res.status(201).json({
      message: 'Instituição criada com sucesso',
      data: instituicao,
    });
  } catch (error) {
    return respondWithConstraintError(res, error) ?? next(error);
  }
}

export async function updateInstituicao(req, res, next) {
  try {
    const id = parseId(req, res);
    if (id === null) return res;

    const { error, data } = instituicaoService.validateInstituicao(req.body, { partial: true });
    if (error) {
      return res.status(400).json({ error });
    }

    let beforeInstituicao = null;
    const instituicao = await instituicaoService.updateInstituicao(id, data, {
      onExisting: (existing) => {
        beforeInstituicao = existing;
      },
    });
    if (!instituicao) {
      return res.status(404).json({ error: 'Instituição não encontrada' });
    }

    const foiDesativada = Boolean(beforeInstituicao?.ativo) && instituicao.ativo === false;
    await recordAuditLog({
      unidadeId: req.unidadeId ?? req.user?.unidade_id ?? null,
      usuarioId: Number(req.user?.id) || null,
      acao: foiDesativada ? 'DEACTIVATE_INSTITUICAO' : 'UPDATE_INSTITUICAO',
      entidade: 'instituicoes',
      entidadeId: id,
      detalhes: buildAuditDiff(beforeInstituicao, instituicao, {
        campos: ['codigo', 'nome', 'cnpj', 'dominio_email', 'ativo'],
        camposComValor: ['ativo'],
      }),
    });

    return res.status(200).json({
      message: 'Instituição atualizada com sucesso',
      data: instituicao,
    });
  } catch (error) {
    if (error instanceof instituicaoService.InstituicaoComUnidadesAtivasError) {
      return res.status(409).json({ error: error.message });
    }
    return respondWithConstraintError(res, error) ?? next(error);
  }
}
