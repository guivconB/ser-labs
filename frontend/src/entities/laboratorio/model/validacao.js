// Limites das colunas de laboratorios, iguais aos do backend (laboratorioServices.js).
export const LIMITES_LABORATORIO = Object.freeze({
  nome: 100,
  localizacao: 120,
  capacidadeMin: 1,
  capacidadeMax: 65535,
  descricao: 2000,
});

export const MENSAGEM_NOME_DUPLICADO = 'Já existe um laboratório com este nome nesta área.';

const SO_DIGITOS = /^\d+$/;

// Valida o formulário (campos em texto) e devolve { erros, dados }.
// erros usa as chaves areaId, nome, capacidade, localizacao e descricao; dados só vem sem erros,
// já no formato do backend (localizacao e descricao vazias viram null).
export function validarLaboratorio(valores, { exigeArea = true } = {}) {
  const erros = {};
  const nome = (valores.nome ?? '').trim();
  const localizacao = (valores.localizacao ?? '').trim();
  const descricao = (valores.descricao ?? '').trim();
  const capacidadeTexto = String(valores.capacidade ?? '').trim();
  const areaId = valores.areaId === undefined || valores.areaId === null ? '' : valores.areaId;

  if (exigeArea && String(areaId) === '') {
    erros.areaId = 'Selecione a área do laboratório.';
  }

  if (!nome) {
    erros.nome = 'Informe o nome do laboratório.';
  } else if (nome.length > LIMITES_LABORATORIO.nome) {
    erros.nome = `O nome pode ter no máximo ${LIMITES_LABORATORIO.nome} caracteres.`;
  }

  const capacidade = SO_DIGITOS.test(capacidadeTexto) ? Number(capacidadeTexto) : NaN;
  if (!capacidadeTexto) {
    erros.capacidade = 'Informe a capacidade.';
  } else if (
    !Number.isInteger(capacidade) ||
    capacidade < LIMITES_LABORATORIO.capacidadeMin ||
    capacidade > LIMITES_LABORATORIO.capacidadeMax
  ) {
    erros.capacidade = `A capacidade deve ser um número inteiro entre ${LIMITES_LABORATORIO.capacidadeMin} e ${LIMITES_LABORATORIO.capacidadeMax}.`;
  }

  if (localizacao.length > LIMITES_LABORATORIO.localizacao) {
    erros.localizacao = `O local pode ter no máximo ${LIMITES_LABORATORIO.localizacao} caracteres.`;
  }

  if (descricao.length > LIMITES_LABORATORIO.descricao) {
    erros.descricao = `A descrição pode ter no máximo ${LIMITES_LABORATORIO.descricao} caracteres.`;
  }

  if (Object.keys(erros).length > 0) return { erros, dados: null };

  const dados = {
    nome,
    capacidade,
    localizacao: localizacao || null,
    descricao: descricao || null,
  };
  if (exigeArea) dados.area_id = Number(areaId);

  return { erros: {}, dados };
}

// Descobre em qual campo do formulário cabe o erro devolvido pelo backend.
// Devolve { campo, mensagem }; campo 'geral' significa "mostrar no topo do modal".
export function interpretarErroDoBackend(error) {
  const mensagem = error?.message || 'Não foi possível salvar o laboratório. Tente de novo.';

  if (error?.status === 409) {
    return { campo: 'nome', mensagem: MENSAGEM_NOME_DUPLICADO };
  }

  if (error?.status === 400) {
    if (/obrigat[óo]rios/i.test(mensagem)) return { campo: 'geral', mensagem };
    if (/^nome\b/i.test(mensagem)) return { campo: 'nome', mensagem };
    if (/^capacidade\b/i.test(mensagem)) return { campo: 'capacidade', mensagem };
    if (/^localizacao\b/i.test(mensagem)) return { campo: 'localizacao', mensagem };
    if (/^descricao\b/i.test(mensagem)) return { campo: 'descricao', mensagem };
    if (/^area_id\b|^[ÁA]rea\b/i.test(mensagem)) return { campo: 'areaId', mensagem };
  }

  return { campo: 'geral', mensagem };
}
