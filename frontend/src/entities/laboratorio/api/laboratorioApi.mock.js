import { mockError, mockResponse } from '@/shared/api';
import { validarId } from '@/shared/lib';
import { MOCK_LABORATORIOS } from './laboratorios.mock.js';

// Versão em memória do cadastro de laboratórios, usada com `npm run dev` (VITE_USE_MOCKS ligado).
// Segue as regras do backend: 404 para id inexistente, 409 para nome repetido na mesma área e
// "já desativado/ativo" ao repetir a ação. Os dados voltam ao original ao recarregar a página.
const AREAS_POR_ID = { 1: 'SAUDE', 2: 'TI' };

const copiar = (valor) => JSON.parse(JSON.stringify(valor));

let laboratorios = copiar(MOCK_LABORATORIOS);

export function resetMockLaboratorios() {
  laboratorios = copiar(MOCK_LABORATORIOS);
}

function nomeJaExiste(areaId, nome, ignorarId = null) {
  const alvo = String(nome).trim().toLocaleLowerCase('pt-BR');
  return laboratorios.some(
    (lab) =>
      lab.id !== ignorarId &&
      lab.area_id === areaId &&
      lab.nome.trim().toLocaleLowerCase('pt-BR') === alvo,
  );
}

function textoOuNulo(valor) {
  const texto = typeof valor === 'string' ? valor.trim() : '';
  return texto || null;
}

function buscarPorId(id) {
  const labId = validarId(id);
  return labId === null ? null : (laboratorios.find((lab) => lab.id === labId) ?? null);
}

// ?area_id= e ?ativo=true|false|todos (sem ativo, só os ativos, como no backend)
export function getLaboratoriosMock({ area_id, ativo } = {}) {
  const situacao = ativo === undefined || ativo === null ? true : ativo;
  const areaId = area_id === undefined || area_id === null || area_id === '' ? null : area_id;

  const filtrados = laboratorios.filter((lab) => {
    if (areaId !== null && lab.area_id !== Number(areaId)) return false;
    if (situacao === 'todos') return true;
    return lab.ativo === (situacao === true || situacao === 'true');
  });

  return mockResponse(filtrados);
}

export function getLaboratorioMock(id) {
  if (validarId(id) === null) return mockError('ID do laboratório inválido', 400);

  const laboratorio = buscarPorId(id);
  return laboratorio ? mockResponse(laboratorio) : mockError('Laboratório não encontrado', 404);
}

export function criarLaboratorioMock({ area_id, nome, capacidade, localizacao, descricao }) {
  const areaId = Number(area_id);
  const areaCodigo = AREAS_POR_ID[areaId];

  if (!areaCodigo) return mockError('Área não encontrada', 400);
  if (nomeJaExiste(areaId, nome)) {
    return mockError('Já existe um laboratório com este nome nesta área', 409);
  }

  const novo = {
    id: Math.max(0, ...laboratorios.map((lab) => lab.id)) + 1,
    area_id: areaId,
    area_codigo: areaCodigo,
    nome: String(nome).trim(),
    localizacao: textoOuNulo(localizacao),
    capacidade: Number(capacidade),
    descricao: textoOuNulo(descricao),
    ativo: true,
    foto_url: null,
    equipamentos: [],
  };
  laboratorios = [...laboratorios, novo];

  return mockResponse(novo);
}

// Substituição completa, como o PUT do backend: localizacao e descricao vazias viram null
export function atualizarLaboratorioMock(id, { nome, capacidade, localizacao, descricao }) {
  const existente = buscarPorId(id);
  if (!existente) return mockError('Laboratório não encontrado', 404);
  if (nomeJaExiste(existente.area_id, nome, existente.id)) {
    return mockError('Já existe um laboratório com este nome nesta área', 409);
  }

  const atualizado = {
    ...existente,
    nome: String(nome).trim(),
    capacidade: Number(capacidade),
    localizacao: textoOuNulo(localizacao),
    descricao: textoOuNulo(descricao),
  };
  laboratorios = laboratorios.map((lab) => (lab.id === existente.id ? atualizado : lab));

  return mockResponse(atualizado);
}

// Só muda quem está na situação oposta; devolve null se não existe ou já estava assim.
function alterarSituacao(id, ativo) {
  const existente = buscarPorId(id);
  if (!existente || existente.ativo === ativo) return null;

  const atualizado = { ...existente, ativo };
  laboratorios = laboratorios.map((lab) => (lab.id === existente.id ? atualizado : lab));
  return atualizado;
}

export function desativarLaboratorioMock(id) {
  if (!alterarSituacao(id, false)) {
    return mockError('Laboratório não encontrado ou já desativado', 404);
  }
  return mockResponse({ message: 'Laboratório desativado com sucesso' });
}

export function reativarLaboratorioMock(id) {
  const atualizado = alterarSituacao(id, true);
  if (!atualizado) return mockError('Laboratório não encontrado ou já ativo', 404);
  return mockResponse(atualizado);
}
