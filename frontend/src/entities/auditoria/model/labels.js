export const ACOES_AUDITORIA = Object.freeze({
  LOGIN_SUCCESS: 'Login realizado',
  LOGIN_FAILED: 'Tentativa de login falhou',
  LOGOUT: 'Logout realizado',
  CHANGE_PASSWORD: 'Senha alterada',
  REQUEST_PASSWORD_RESET: 'Recuperação de senha solicitada',
  RESET_PASSWORD: 'Senha redefinida',
  UPDATE_OWN_PROFILE: 'Dados próprios atualizados',
  CREATE_USER: 'Usuário criado',
  UPDATE_USER: 'Usuário editado',
  DEACTIVATE_USER: 'Usuário desativado',
  REACTIVATE_USER: 'Usuário reativado',
  IMPORT_USERS: 'Usuários importados (CSV)',
  CREATE_RESERVATION: 'Reserva criada',
  APPROVE_RESERVATION: 'Reserva aprovada',
  REJECT_RESERVATION: 'Reserva rejeitada',
  CANCEL_RESERVATION: 'Reserva cancelada',
  REQUEST_TROCA: 'Troca solicitada',
  ACCEPT_TROCA: 'Troca aceita',
  REJECT_TROCA: 'Troca recusada',
  CANCEL_TROCA: 'Troca cancelada',
  START_CLASS: 'Aula iniciada',
  FINISH_CLASS: 'Aula finalizada',
  CREATE_FEEDBACK: 'Feedback enviado',
  LGPD_CONSENT: 'Consentimento LGPD registrado',
  LGPD_EXPORT_DATA: 'Dados pessoais exportados (LGPD)',
  LGPD_ANONYMIZE_ACCOUNT: 'Conta anonimizada (LGPD)',
  EXPORT_RELATORIO_CSV: 'Relatório exportado (CSV)',
  EXPORT_RELATORIO_PDF: 'Relatório exportado (PDF)',
  EXPORT_AUDITORIA_CSV: 'Histórico exportado (CSV)',
  CREATE_LABORATORIO: 'Laboratório criado',
  UPDATE_LABORATORIO: 'Laboratório editado',
  DEACTIVATE_LABORATORIO: 'Laboratório desativado',
  REACTIVATE_LABORATORIO: 'Laboratório reativado',
  CREATE_EQUIPAMENTO: 'Equipamento cadastrado',
  UPDATE_EQUIPAMENTO: 'Equipamento editado',
  DELETE_EQUIPAMENTO: 'Equipamento removido',
  CREATE_TURMA: 'Turma criada',
  UPDATE_TURMA: 'Turma editada',
  DELETE_TURMA: 'Turma removida',
  IMPORT_TURMAS: 'Turmas importadas (CSV)',
  CREATE_UNIDADE: 'Unidade criada',
  UPDATE_UNIDADE: 'Unidade editada',
  DEACTIVATE_UNIDADE: 'Unidade desativada',
  CREATE_INSTITUICAO: 'Instituição criada',
  UPDATE_INSTITUICAO: 'Instituição editada',
  DEACTIVATE_INSTITUICAO: 'Instituição desativada',
  CREATE_VINCULO: 'Vínculo criado',
  UPDATE_VINCULO: 'Vínculo editado',
  DELETE_VINCULO: 'Vínculo removido',
});

export const ENTIDADES_AUDITORIA = Object.freeze({
  autenticacao: 'Autenticação',
  usuarios: 'Usuários',
  reservas: 'Reservas',
  solicitacoes_troca: 'Trocas',
  uso_laboratorio: 'Aulas',
  feedbacks: 'Feedbacks',
  lgpd: 'LGPD',
  relatorios: 'Relatórios',
  auditoria: 'Auditoria',
  laboratorios: 'Laboratórios',
  equipamentos: 'Equipamentos',
  turmas: 'Turmas',
  unidades: 'Unidades',
  instituicoes: 'Instituições',
  usuario_unidades: 'Vínculos',
});

export const RESULTADOS_AUDITORIA = Object.freeze({
  SUCESSO: 'Sucesso',
  FALHA: 'Falha',
});

const MOTIVOS_LABELS = Object.freeze({
  EMAIL_INEXISTENTE: 'E-mail não encontrado',
  SENHA_INCORRETA: 'Senha incorreta',
  CONTA_INATIVA: 'Conta inativa',
  SENHA_IGUAL_ATUAL: 'Nova senha igual à atual',
  TOKEN_INVALIDO_OU_EXPIRADO: 'Link inválido ou expirado',
  INTERVALO_MINIMO: 'Aguardando intervalo entre pedidos',
});

const CAMPOS_LABELS = Object.freeze({
  nome: 'Nome',
  email: 'E-mail',
  matricula: 'Matrícula',
  curso_vinculado: 'Curso',
  setor: 'Setor',
  turno: 'Turno',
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

export function formatResultadoAuditoria(resultado) {
  if (!resultado) return RESULTADOS_AUDITORIA.SUCESSO;
  return RESULTADOS_AUDITORIA[resultado] ?? resultado;
}

export function formatEntidadeAuditoria(entidade, entidadeId, entidadeCodigo = null) {
  const nome = ENTIDADES_AUDITORIA[entidade] ?? entidade ?? '—';
  if (entidadeCodigo) {
    return `${nome} · ${entidadeCodigo}`;
  }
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

  if (detalhes.motivo) {
    partes.push(`Motivo: ${MOTIVOS_LABELS[detalhes.motivo] ?? detalhes.motivo}`);
  }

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

  if (detalhes.qtd_blocos != null) {
    partes.push(`Blocos: ${detalhes.qtd_blocos}`);
  }

  if (detalhes.nota != null) {
    partes.push(`Nota: ${detalhes.nota}/5`);
  }

  if (detalhes.formato) {
    partes.push(`Formato: ${detalhes.formato}`);
  }

  if (detalhes.mes_ano) {
    partes.push(`Período: ${detalhes.mes_ano}`);
  }

  if (typeof detalhes.total_exportado === 'number') {
    partes.push(
      `Linhas: ${detalhes.total_exportado}${detalhes.truncado ? ' (limite atingido)' : ''}`,
    );
  }

  if (detalhes.timezone) {
    partes.push(`Fuso: ${detalhes.timezone}`);
  }

  if (detalhes.capacidade != null) {
    partes.push(`Capacidade: ${detalhes.capacidade}`);
  }

  if (detalhes.estado) {
    partes.push(`Estado: ${detalhes.estado}`);
  }

  if (detalhes.quantidade != null) {
    partes.push(`Qtd: ${detalhes.quantidade}`);
  }

  if (detalhes.versao) {
    partes.push(`Versão: ${detalhes.versao}`);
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

export function formatDataDiaAuditoria(valor, timezone = 'America/Maceio') {
  if (!valor) return 'Sem data';
  const date = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(date.getTime())) return String(valor);
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: timezone || 'America/Maceio',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(date);
  }
}

export function formatHoraAuditoria(valor, timezone = 'America/Maceio') {
  if (!valor) return '—';
  const date = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(date.getTime())) return String(valor);
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: timezone || 'America/Maceio',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
}

/**
 * Agrupa registros de atividades por dia (no fuso da unidade), mantendo a ordem original.
 */
export function agruparAtividadesPorDia(registros = [], fallbackTimezone = 'America/Maceio') {
  if (!Array.isArray(registros) || registros.length === 0) return [];
  const grupos = new Map();
  for (const item of registros) {
    const zone = item?.unidade_timezone || fallbackTimezone;
    const dia = formatDataDiaAuditoria(item?.criado_em, zone);
    if (!grupos.has(dia)) {
      grupos.set(dia, []);
    }
    grupos.get(dia).push(item);
  }
  return Array.from(grupos.entries()).map(([dia, itens]) => ({ dia, itens }));
}
