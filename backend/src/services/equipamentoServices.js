import * as equipamentoModel from '../models/equipamentoModel.js';
import * as laboratorioModel from '../models/laboratorioModel.js';

export const ESTADOS_EQUIPAMENTO = ['OPERACIONAL', 'EM_MANUTENCAO', 'INATIVO'];

function serviceError(message, status, code) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

export function validateEquipamentoPayload(body, { isCreate = false } = {}) {
  const errors = [];
  const { nome, descricao, patrimonio, quantidade, estado, bancada_id } = body ?? {};

  if (typeof nome !== 'string' || nome.trim().length === 0 || nome.trim().length > 120) {
    errors.push('nome é obrigatório e deve ter no máximo 120 caracteres');
  }

  let normalizedDescricao = null;
  if (descricao !== undefined && descricao !== null && descricao !== '') {
    if (typeof descricao !== 'string' || descricao.trim().length > 2000) {
      errors.push('descricao deve ter no máximo 2000 caracteres');
    } else {
      normalizedDescricao = descricao.trim();
    }
  }

  let normalizedPatrimonio = null;
  if (patrimonio !== undefined && patrimonio !== null && patrimonio !== '') {
    if (typeof patrimonio !== 'string' || patrimonio.trim().length > 40) {
      errors.push('patrimonio deve ter no máximo 40 caracteres');
    } else {
      normalizedPatrimonio = patrimonio.trim();
    }
  }

  let normalizedQuantidade = isCreate && quantidade === undefined ? 1 : Number(quantidade);
  if (
    !Number.isInteger(normalizedQuantidade) ||
    normalizedQuantidade < 1 ||
    normalizedQuantidade > 65535
  ) {
    errors.push('quantidade deve ser um inteiro maior ou igual a 1');
  }

  const normalizedEstado = isCreate && estado === undefined ? 'OPERACIONAL' : estado;
  if (!ESTADOS_EQUIPAMENTO.includes(normalizedEstado)) {
    errors.push('estado deve ser OPERACIONAL, EM_MANUTENCAO ou INATIVO');
  }

  let normalizedBancadaId = null;
  if (bancada_id !== undefined && bancada_id !== null && bancada_id !== '') {
    const parsedBancada = Number(bancada_id);
    if (!Number.isInteger(parsedBancada) || parsedBancada <= 0) {
      errors.push('bancada_id inválido');
    } else {
      normalizedBancadaId = parsedBancada;
    }
  }

  if (errors.length > 0) {
    throw serviceError(errors[0], 400, 'INVALID_EQUIPAMENTO');
  }

  return {
    nome: nome.trim(),
    descricao: normalizedDescricao,
    patrimonio: normalizedPatrimonio,
    quantidade: normalizedQuantidade,
    estado: normalizedEstado,
    bancada_id: normalizedBancadaId,
  };
}

function assertTecnicoArea(user, areaId) {
  if (user?.perfil !== 'TECNICO') return;
  if (user.area_id == null) {
    throw serviceError('Técnico sem área atribuída', 403, 'FORBIDDEN');
  }
  if (Number(areaId) !== Number(user.area_id)) {
    throw serviceError('Você só pode gerenciar equipamentos da sua área', 403, 'FORBIDDEN');
  }
}

export async function listEquipamentos({ user, unidadeId, laboratorio_id, estado } = {}) {
  const filters = {
    unidade_id: unidadeId ?? null,
    laboratorio_id: laboratorio_id ? Number(laboratorio_id) : null,
    estado: estado || null,
  };

  if (estado && !ESTADOS_EQUIPAMENTO.includes(estado)) {
    throw serviceError('estado inválido', 400, 'INVALID_EQUIPAMENTO');
  }

  if (user?.perfil === 'TECNICO') {
    if (user.area_id == null) {
      throw serviceError('Técnico sem área atribuída', 403, 'FORBIDDEN');
    }
    filters.area_id = user.area_id;
  }

  return await equipamentoModel.findAll(filters);
}

export async function listEquipamentosByLaboratorio(laboratorioId, unidadeId = null) {
  const lab =
    unidadeId != null
      ? await laboratorioModel.findById(laboratorioId, unidadeId)
      : await laboratorioModel.findById(laboratorioId);
  if (!lab) {
    throw serviceError('Laboratório não encontrado', 404, 'LABORATORIO_NOT_FOUND');
  }
  return await equipamentoModel.findByLaboratorio(laboratorioId, unidadeId);
}

async function assertBancadaBelongsToLab(bancadaId, laboratorioId) {
  if (bancadaId == null) return;
  if (typeof equipamentoModel.findBancadaById !== 'function') return;
  const bancada = await equipamentoModel.findBancadaById(bancadaId);
  if (!bancada || Number(bancada.laboratorio_id) !== Number(laboratorioId)) {
    throw serviceError('Bancada não pertence a este laboratório', 400, 'INVALID_BANCADA');
  }
}

export async function createEquipamento(laboratorioId, body, user, unidadeId = null) {
  const lab =
    unidadeId != null
      ? await laboratorioModel.findById(laboratorioId, unidadeId)
      : await laboratorioModel.findById(laboratorioId);
  if (!lab) {
    throw serviceError('Laboratório não encontrado', 404, 'LABORATORIO_NOT_FOUND');
  }

  assertTecnicoArea(user, lab.area_id);
  const data = validateEquipamentoPayload(body, { isCreate: true });
  await assertBancadaBelongsToLab(data.bancada_id, laboratorioId);

  try {
    return await equipamentoModel.create({
      laboratorio_id: laboratorioId,
      ...data,
      atualizado_por: user.id,
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw serviceError('Patrimônio já cadastrado', 409, 'DUPLICATE_PATRIMONIO');
    }
    if (error?.code === 'ER_NO_REFERENCED_ROW_2') {
      throw serviceError('Bancada informada não existe', 400, 'INVALID_BANCADA');
    }
    throw error;
  }
}

export async function updateEquipamento(id, body, user, unidadeId = null) {
  const existing = await equipamentoModel.findById(id, unidadeId);
  if (!existing) {
    throw serviceError('Equipamento não encontrado', 404, 'EQUIPAMENTO_NOT_FOUND');
  }

  assertTecnicoArea(user, existing.area_id);
  const data = validateEquipamentoPayload(body, { isCreate: false });
  await assertBancadaBelongsToLab(data.bancada_id, existing.laboratorio_id);

  try {
    return await equipamentoModel.updateById(id, {
      ...data,
      atualizado_por: user.id,
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw serviceError('Patrimônio já cadastrado', 409, 'DUPLICATE_PATRIMONIO');
    }
    if (error?.code === 'ER_NO_REFERENCED_ROW_2') {
      throw serviceError('Bancada informada não existe', 400, 'INVALID_BANCADA');
    }
    throw error;
  }
}

export async function deleteEquipamento(id, user, unidadeId = null) {
  const existing = await equipamentoModel.findById(id, unidadeId);
  if (!existing) {
    throw serviceError('Equipamento não encontrado', 404, 'EQUIPAMENTO_NOT_FOUND');
  }

  assertTecnicoArea(user, existing.area_id);

  if (await equipamentoModel.hasOcorrencias(id)) {
    const updated = await equipamentoModel.inactivateById(id, user.id);
    return {
      inactivated: true,
      deleted: false,
      equipamento: updated,
      message: 'Equipamento possui ocorrências registradas e foi marcado como INATIVO.',
    };
  }

  try {
    await equipamentoModel.deleteById(id);
    return {
      inactivated: false,
      deleted: true,
      message: 'Equipamento removido com sucesso',
    };
  } catch (error) {
    if (error?.code === 'ER_ROW_IS_REFERENCED_2') {
      const updated = await equipamentoModel.inactivateById(id, user.id);
      return {
        inactivated: true,
        deleted: false,
        equipamento: updated,
        message: 'Equipamento possui histórico vinculado e foi marcado como INATIVO.',
      };
    }
    throw error;
  }
}
