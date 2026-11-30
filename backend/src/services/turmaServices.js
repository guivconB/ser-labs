import { parse } from 'csv-parse/sync';
import * as turmaModel from '../models/turmaModel.js';
import * as userModel from '../models/userModel.js';

const TURNOS = new Set(['MANHA', 'TARDE', 'NOITE']);
// Mesmos tamanhos das colunas da tabela turmas: o que passar disso é 400 aqui, não 500 no banco.
const TAMANHO_MAXIMO = {
  curso: 120,
  disciplina: 120,
  periodo: 30,
  turma: 60,
  lider: 120,
  modalidade: 60,
  horario: 120,
  dias_semana: 60,
};
const QTD_ALUNOS_MAXIMA = 65_535; // SMALLINT UNSIGNED

export function isValidTurmaId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

// Aceita número inteiro ou texto só com dígitos ("25"); booleano, "1.5", "" e afins ficam de fora.
function inteiroPositivo(valor) {
  if (typeof valor === 'number') return Number.isSafeInteger(valor) && valor > 0 ? valor : null;
  if (typeof valor === 'string' && /^\s*\d+\s*$/.test(valor)) {
    const numero = Number(valor);
    return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
  }
  return null;
}

// Devolve { valor } ou { erro }. Campo opcional vazio vira null.
function texto(body, campo, { obrigatorio = false, rotulo = campo } = {}) {
  const valor = body[campo];
  if (valor == null || (typeof valor === 'string' && !valor.trim())) {
    return obrigatorio ? { erro: `${rotulo} é obrigatório` } : { valor: null };
  }
  if (typeof valor !== 'string') return { erro: `${rotulo} deve ser um texto` };
  const limpo = valor.trim();
  if (limpo.length > TAMANHO_MAXIMO[campo]) {
    return { erro: `${rotulo} deve ter no máximo ${TAMANHO_MAXIMO[campo]} caracteres` };
  }
  return { valor: limpo };
}

export function validateTurma(body) {
  if (body == null || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Dados da turma inválidos' };
  }

  const docenteId = inteiroPositivo(body.docente_id);
  if (docenteId == null) return { error: 'docente_id inválido' };

  const textos = {};
  const regras = [
    ['curso', { obrigatorio: true }],
    ['turma', { obrigatorio: true, rotulo: 'turma' }],
    ['disciplina'],
    ['periodo'],
    ['lider'],
    ['modalidade'],
    ['horario'],
    ['dias_semana'],
  ];
  for (const [campo, opcoes] of regras) {
    const { valor, erro } = texto(body, campo, opcoes);
    if (erro)
      return { error: campo === 'turma' ? erro.replace('obrigatório', 'obrigatória') : erro };
    textos[campo] = valor;
  }

  const qtdAlunos = inteiroPositivo(body.qtd_alunos);
  if (qtdAlunos == null || qtdAlunos > QTD_ALUNOS_MAXIMA) {
    return { error: 'qtd_alunos deve ser um inteiro positivo' };
  }

  const { turno, ativo } = body;
  if (turno != null && !TURNOS.has(turno)) return { error: 'turno inválido' };
  if (ativo !== undefined && typeof ativo !== 'boolean') {
    return { error: 'ativo deve ser booleano' };
  }

  const data = {
    docente_id: docenteId,
    curso: textos.curso,
    disciplina: textos.disciplina,
    periodo: textos.periodo,
    turma: textos.turma,
    qtd_alunos: qtdAlunos,
    lider: textos.lider,
    turno: turno || null,
    modalidade: textos.modalidade,
    horario: textos.horario,
    dias_semana: textos.dias_semana,
  };
  if (ativo !== undefined) data.ativo = ativo;
  return { data };
}

export const getMinhasTurmas = (id, unidadeId = undefined) =>
  unidadeId !== undefined ? turmaModel.findMine(id, unidadeId) : turmaModel.findMine(id);
export const getTurmas = (unidadeId = undefined) =>
  unidadeId !== undefined ? turmaModel.findAll(unidadeId) : turmaModel.findAll();
async function validateDocente(docenteId, unidadeId = undefined) {
  const docente = await userModel.findById(docenteId);
  if (!docente || docente.perfil !== 'DOCENTE') {
    const error = new Error('docente_id deve corresponder a um Docente existente');
    error.code = 'INVALID_TURMA';
    throw error;
  }

  if (unidadeId !== undefined && unidadeId !== null) {
    if (typeof userModel.findUserUnitLink === 'function') {
      const link = await userModel.findUserUnitLink(docenteId, unidadeId);
      if (!link || link.perfil !== 'DOCENTE') {
        const error = new Error(
          'docente_id deve corresponder a um Docente vinculado a esta unidade',
        );
        error.code = 'INVALID_TURMA';
        throw error;
      }
    } else if (docente.unidade_id != null && Number(docente.unidade_id) !== Number(unidadeId)) {
      const error = new Error('docente_id deve corresponder a um Docente vinculado a esta unidade');
      error.code = 'INVALID_TURMA';
      throw error;
    }
  }
}

export async function createTurma(data) {
  await validateDocente(data.docente_id, data.unidade_id);
  return await turmaModel.create({ ...data, ativo: true });
}

export async function updateTurma(id, data, unidadeId = undefined) {
  await validateDocente(data.docente_id, unidadeId);
  const existing =
    unidadeId !== undefined
      ? await turmaModel.findById(id, unidadeId)
      : await turmaModel.findById(id);
  if (!existing) return null;
  return await turmaModel.update(id, { ...data, ativo: data.ativo ?? existing.ativo });
}
export const deleteTurma = (id, unidadeId = undefined) =>
  unidadeId !== undefined ? turmaModel.remove(id, unidadeId) : turmaModel.remove(id);

export async function importTurmasFromCsv(buffer, { unidade_id } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const error = new Error('Arquivo CSV vazio');
    error.code = 'INVALID_CSV';
    throw error;
  }

  const content = buffer
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!content) {
    const error = new Error('Arquivo CSV vazio');
    error.code = 'INVALID_CSV';
    throw error;
  }

  let records;
  try {
    records = parse(content, {
      columns: (header) => header.map((col) => String(col).trim().toLowerCase()),
      skip_empty_lines: true,
      trim: true,
      bom: true,
      delimiter: [',', ';'],
      relax_column_count: true,
    });
  } catch {
    const error = new Error('Arquivo CSV inválido ou malformado');
    error.code = 'INVALID_CSV';
    throw error;
  }

  if (!Array.isArray(records) || records.length === 0) {
    const error = new Error('O arquivo CSV não possui linhas de dados');
    error.code = 'INVALID_CSV';
    throw error;
  }

  let criados = 0;
  const erros = [];

  for (const [index, row] of records.entries()) {
    const linha = index + 2;
    try {
      let docenteId = row.docente_id;
      const docenteEmail =
        typeof row.docente_email === 'string' ? row.docente_email.trim().toLowerCase() : '';

      if (!docenteId && docenteEmail) {
        const docente = await userModel.findByEmail(docenteEmail);
        if (!docente) {
          erros.push({ linha, motivo: `Docente não encontrado para o e-mail ${docenteEmail}` });
          continue;
        }
        docenteId = docente.id;
      }

      const payloadRaw = {
        docente_id: docenteId,
        curso: row.curso,
        disciplina: row.disciplina || null,
        periodo: row.periodo || null,
        turma: row.turma,
        qtd_alunos: row.qtd_alunos,
        lider: row.lider || null,
        turno: row.turno ? String(row.turno).trim().toUpperCase() : null,
        modalidade: row.modalidade || null,
        horario: row.horario || null,
        dias_semana: row.dias_semana ? String(row.dias_semana).trim().toUpperCase() : null,
      };

      const { error, data } = validateTurma(payloadRaw);
      if (error) {
        erros.push({ linha, motivo: error });
        continue;
      }

      await createTurma(unidade_id !== undefined ? { ...data, unidade_id } : data);
      criados += 1;
    } catch (error) {
      erros.push({ linha, motivo: error?.message || 'Erro ao processar linha' });
    }
  }

  return { criados, erros };
}
