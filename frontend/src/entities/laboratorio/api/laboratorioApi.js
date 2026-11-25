import { del, get, patch, post, put } from '@/shared/api';

// Cadastro de laboratórios (lista, detalhe, criar, editar, desativar, reativar), status ao vivo e
// dashboard do laboratório: backend real.
export const LABORATORIOS_ENDPOINT = '/api/laboratorios';

// Monta "?area_id=1&ativo=todos" só com os filtros informados.
// ativo aceita true, false ou 'todos'; sem ele o backend lista só os ativos.
function montarQuery({ area_id, ativo } = {}) {
  const params = new URLSearchParams();
  if (area_id !== undefined && area_id !== null && area_id !== '') {
    params.set('area_id', String(area_id));
  }
  if (ativo !== undefined && ativo !== null) {
    params.set('ativo', String(ativo));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

// O backend responde { message, data }; as telas usam só o conteúdo de data.
function extrairData(response) {
  return response?.data ?? response;
}

// GET /api/laboratorios?area_id=&ativo=
// Devolve a lista de { id, area_id, area_codigo, nome, localizacao, capacidade, descricao, ativo }.
// Inativos (ativo=false ou 'todos') só são liberados pelo backend para Técnico e Coordenação.
export async function getLaboratorios(filtros = {}) {
  const response = await get(`${LABORATORIOS_ENDPOINT}${montarQuery(filtros || {})}`);
  const lista = extrairData(response);
  return Array.isArray(lista) ? lista : [];
}

// GET /api/laboratorios/status-ao-vivo
// Junta cada laboratório com a situação dele agora, para o painel ao vivo dos técnicos.
export async function getStatusAoVivo() {
  const [laboratorios, response] = await Promise.all([
    getLaboratorios({ ativo: true }),
    get(`${LABORATORIOS_ENDPOINT}/status-ao-vivo`),
  ]);
  const listaStatus = extrairData(response);
  const porLaboratorio = new Map(
    (Array.isArray(listaStatus) ? listaStatus : []).map((status) => [
      status.laboratorio_id,
      status,
    ]),
  );

  return laboratorios.map((laboratorio) => ({
    ...laboratorio,
    status: porLaboratorio.get(laboratorio.id) ?? { situacao: 'LIVRE' },
  }));
}

// GET /api/laboratorios/:id
// Um laboratório só (404 se não existe ou, para o Docente, se está inativo).
export async function getLaboratorio(id) {
  const response = await get(`${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}`);
  return extrairData(response);
}

// Campos que o backend aceita no corpo; localizacao e descricao vazias viram null lá.
function montarCorpo({ area_id, nome, capacidade, localizacao, descricao }, { comArea }) {
  const corpo = { nome, capacidade, localizacao, descricao };
  if (comArea) corpo.area_id = area_id;
  return corpo;
}

// POST /api/laboratorios (Técnico e Coordenação)
// Erros: 400 com a mensagem de validação e 409 "Já existe um laboratório com este nome nesta área".
export async function criarLaboratorio(dados) {
  const response = await post(LABORATORIOS_ENDPOINT, montarCorpo(dados, { comArea: true }));
  return extrairData(response);
}

// PUT /api/laboratorios/:id (Técnico e Coordenação)
// Substituição completa: a área não muda (por isso não vai no corpo) e localizacao/descricao
// omitidas viram null, então a tela sempre manda os valores atuais.
export async function atualizarLaboratorio(id, dados) {
  const response = await put(
    `${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}`,
    montarCorpo(dados, { comArea: false }),
  );
  return extrairData(response);
}

// DELETE /api/laboratorios/:id (só Coordenação): desativa, não apaga.
// 404 "Laboratório não encontrado ou já desativado" se já estava inativo.
export async function desativarLaboratorio(id) {
  return del(`${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}`);
}

// PATCH /api/laboratorios/:id/reativar (só Coordenação): devolve o laboratório atualizado.
// 404 "Laboratório não encontrado ou já ativo" se já estava ativo.
export async function reativarLaboratorio(id) {
  const response = await patch(`${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}/reativar`);
  return extrairData(response);
}

// GET /api/laboratorios/:id/dashboard?periodo=DIA|SEMANA|MES
// Números do laboratório no período escolhido, mais os agendamentos da semana.
export async function getDashboardLaboratorio(id, periodo = 'SEMANA') {
  const query = periodo ? `?periodo=${encodeURIComponent(periodo)}` : '';
  const response = await get(
    `${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}/dashboard${query}`,
  );
  return extrairData(response);
}

// POST /api/laboratorios/:id/foto (Técnico e Coordenação)
export async function uploadFotoLaboratorio(id, arquivo) {
  const formData = new FormData();
  formData.append('foto', arquivo);
  const response = await post(`${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}/foto`, formData);
  return extrairData(response);
}

// DELETE /api/laboratorios/:id/foto (Técnico e Coordenação)
export async function removerFotoLaboratorio(id) {
  const response = await del(`${LABORATORIOS_ENDPOINT}/${encodeURIComponent(id)}/foto`);
  return extrairData(response);
}

// GET /api/laboratorios/:id/equipamentos
export async function getEquipamentosLaboratorio(laboratorioId) {
  const response = await get(
    `${LABORATORIOS_ENDPOINT}/${encodeURIComponent(laboratorioId)}/equipamentos`,
  );
  const lista = extrairData(response);
  return Array.isArray(lista) ? lista : [];
}

// POST /api/laboratorios/:id/equipamentos (Técnico e Coordenação)
export async function criarEquipamento(laboratorioId, dados) {
  const response = await post(
    `${LABORATORIOS_ENDPOINT}/${encodeURIComponent(laboratorioId)}/equipamentos`,
    dados,
  );
  return extrairData(response);
}

// PUT /api/equipamentos/:id (Técnico e Coordenação)
export async function atualizarEquipamento(id, dados) {
  const response = await put(`/api/equipamentos/${encodeURIComponent(id)}`, dados);
  return extrairData(response);
}

// DELETE /api/equipamentos/:id (Técnico e Coordenação)
export async function removerEquipamento(id) {
  return del(`/api/equipamentos/${encodeURIComponent(id)}`);
}
