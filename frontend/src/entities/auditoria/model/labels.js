export const ACOES_AUDITORIA = Object.freeze({
  CREATE_USER: 'Usuário criado',
  UPDATE_USER: 'Usuário editado',
  DEACTIVATE_USER: 'Usuário desativado',
  REACTIVATE_USER: 'Usuário reativado',
  IMPORT_USERS: 'Usuários importados (CSV)',
  IMPORT_TURMAS: 'Turmas importadas (CSV)',
  APPROVE_RESERVATION: 'Reserva aprovada',
  REJECT_RESERVATION: 'Reserva rejeitada',
  CANCEL_RESERVATION: 'Reserva cancelada',
  CREATE_UNIDADE: 'Unidade criada',
  UPDATE_UNIDADE: 'Unidade editada',
  DEACTIVATE_UNIDADE: 'Unidade desativada',
  CREATE_INSTITUICAO: 'Instituição criada',
  UPDATE_INSTITUICAO: 'Instituição editada',
  DEACTIVATE_INSTITUICAO: 'Instituição desativada',
  CREATE_VINCULO: 'Vínculo criado',
  UPDATE_VINCULO: 'Vínculo editado',
  DELETE_VINCULO: 'Vínculo removido',
  CREATE_LABORATORIO: 'Laboratório criado',
  UPDATE_LABORATORIO: 'Laboratório editado',
  DEACTIVATE_LABORATORIO: 'Laboratório desativado',
  REACTIVATE_LABORATORIO: 'Laboratório reativado',
});

export const ENTIDADES_AUDITORIA = Object.freeze({
  usuarios: 'Usuários',
  unidades: 'Unidades',
  instituicoes: 'Instituições',
  usuario_unidades: 'Vínculos',
  laboratorios: 'Laboratórios',
  reservas: 'Reservas',
  turmas: 'Turmas',
});

const CAMPOS_LABELS = Object.freeze({
  nome: 'Nome',
  email: 'E-mail',
  codigo: 'Código',
  cidade: 'Cidade',
  uf: 'UF',
  timezone: 'Fuso horário',
  ativo: 'Status',
  cnpj: 'CNPJ',
  dominio_email: 'Domínio de e-mail',
  area_id: 'Área',
  capacidade: 'Capacidade',
  localizacao: 'Localização',
  descricao: 'Descrição',
  perfil: 'Perfil',
  padrao: 'Unidade padrão',
});

export function formatAcaoAuditoria(acao) {
  if (!acao) return '—';
  return ACOES_AUDITORIA[acao] ?? acao;
}

export function formatEntidadeAuditoria(entidade, entidadeId) {
  const nome = ENTIDADES_AUDITORIA[entidade] ?? entidade ?? '—';
  if (entidadeId != null) {
    return `${nome} #${entidadeId}`;
  }
  return nome;
}

function formatValorLegivel(campo, valor) {
  if (valor === null || valor === undefined) return '—';
  if (typeof valor === 'boolean') {
    if (campo === 'ativo') return valor ? 'Ativo' : 'Inativo';
    return valor ? 'Sim' : 'Não';
  }
  return String(valor);
}

export function formatResumoDetalhes(detalhes) {
  if (!detalhes || typeof detalhes !== 'object') return '—';

  const partes = [];

  if (Array.isArray(detalhes.campos_alterados) && detalhes.campos_alterados.length > 0) {
    const nomes = detalhes.campos_alterados.map((c) => CAMPOS_LABELS[c] ?? c);
    partes.push(`Campos: ${nomes.join(', ')}`);
  }

  if (detalhes.alteracoes && typeof detalhes.alteracoes === 'object') {
    const mudancas = Object.entries(detalhes.alteracoes).map(([campo, diff]) => {
      const rotulo = CAMPOS_LABELS[campo] ?? campo;
      const antes = formatValorLegivel(campo, diff?.antes);
      const depois = formatValorLegivel(campo, diff?.depois);
      return `${rotulo}: ${antes} → ${depois}`;
    });
    if (mudancas.length > 0) partes.push(mudancas.join('; '));
  }

  if (typeof detalhes.criados === 'number') {
    const erros = typeof detalhes.erros === 'number' ? detalhes.erros : 0;
    partes.push(`Criados: ${detalhes.criados} · Erros: ${erros}`);
  }

  if (detalhes.perfil) {
    partes.push(`Perfil: ${detalhes.perfil}`);
  }

  if (detalhes.codigo) {
    partes.push(`Código: ${detalhes.codigo}`);
  }

  if (detalhes.timezone) {
    partes.push(`Fuso: ${detalhes.timezone}`);
  }

  if (detalhes.capacidade != null) {
    partes.push(`Capacidade: ${detalhes.capacidade}`);
  }

  if (detalhes.justificativa) {
    const texto = String(detalhes.justificativa);
    partes.push(`Justificativa: ${texto.length > 80 ? `${texto.slice(0, 77)}...` : texto}`);
  }

  if (detalhes.perfil_autor) {
    partes.push(`Autor: ${detalhes.perfil_autor}`);
  }

  return partes.length > 0 ? partes.join(' · ') : '—';
}

export function formatDataHoraAuditoria(valor, timezone = 'America/Maceio') {
  if (!valor) return '—';
  const date = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(date.getTime())) return String(valor);

  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: timezone || 'America/Maceio',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
}
