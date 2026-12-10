import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ACOES_AUDITORIA,
  ENTIDADES_AUDITORIA,
  RESULTADOS_AUDITORIA,
  agruparAtividadesPorDia,
  exportarAuditoriaCsv,
  formatAcaoAuditoria,
  formatDataHoraAuditoria,
  formatEntidadeAuditoria,
  formatHoraAuditoria,
  formatResultadoAuditoria,
  formatResumoDetalhes,
  getAuditoria,
} from '@/entities/auditoria';
import {
  PERFIL_LABEL,
  PERFIS,
  PERMISSOES,
  hasPermission,
  listUsers,
  useSession,
} from '@/entities/user';
import { getDashboardLaboratorioPath } from '@/shared/config/routes.js';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { DataTable } from '@/shared/ui/DataTable';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import './TrilhaAuditoria.css';

const FILTROS_INICIAIS = Object.freeze({
  de: '',
  ate: '',
  acao: '',
  entidade: '',
  resultado: '',
  usuario_id: '',
});

const LIMIT_PADRAO = 20;

const OPCOES_ACAO = Object.entries(ACOES_AUDITORIA);
const OPCOES_ENTIDADE = Object.entries(ENTIDADES_AUDITORIA);
const OPCOES_RESULTADO = Object.entries(RESULTADOS_AUDITORIA);

function ordenarAutores(resposta) {
  const lista = Array.isArray(resposta?.data)
    ? resposta.data
    : Array.isArray(resposta)
      ? resposta
      : [];
  return lista
    .filter((u) => u && u.id != null && u.nome)
    .map((u) => ({ id: String(u.id), nome: u.nome, perfil: u.perfil }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function resolverTimezoneUnidade(user) {
  if (user?.unidade?.timezone) return user.unidade.timezone;
  const unidades = Array.isArray(user?.unidades) ? user.unidades : [];
  const ativa = unidades.find((u) => Number(u.id) === Number(user?.unidade_id));
  return ativa?.timezone || user?.timezone || 'America/Maceio';
}

function dispararDownloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function renderEntidade(item) {
  const rotulo = formatEntidadeAuditoria(item.entidade, item.entidade_id, item.entidade_codigo);
  if (item.entidade === 'laboratorios' && item.entidade_id != null) {
    return (
      <Link
        to={getDashboardLaboratorioPath(item.entidade_id)}
        className="trilha-auditoria__entidade-link"
      >
        {rotulo}
      </Link>
    );
  }
  if (item.entidade === 'reservas' && item.entidade_codigo) {
    return (
      <span className="trilha-auditoria__entidade-codigo" title={`Reserva #${item.entidade_id}`}>
        {rotulo}
      </span>
    );
  }
  return rotulo;
}

function renderResultadoBadge(resultado) {
  const isFalha = resultado === 'FALHA';
  return (
    <Badge tone={isFalha ? 'danger' : 'success'} size="sm" dot>
      {formatResultadoAuditoria(resultado)}
    </Badge>
  );
}

function renderPerfilBadge(perfil) {
  if (!perfil) return <span className="trilha-auditoria__muted">—</span>;
  return (
    <Badge tone="neutral" size="sm">
      {PERFIL_LABEL[perfil] ?? perfil}
    </Badge>
  );
}

export function TrilhaAuditoria() {
  const { user } = useSession();
  const toast = useToast();
  const podeConsultar = hasPermission(user?.perfil, PERMISSOES.VER_AUDITORIA);
  const isAdmin = user?.perfil === PERFIS.ADMIN;
  const unidadeAtivaId = user?.unidade?.id ?? user?.unidade_id ?? null;
  const timezone = resolverTimezoneUnidade(user);

  const headingRef = useRef(null);
  const timelineHeadingRef = useRef(null);

  const [rascunho, setRascunho] = useState(FILTROS_INICIAIS);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [erroFiltro, setErroFiltro] = useState('');
  const [page, setPage] = useState(1);
  const [usuarioFocado, setUsuarioFocado] = useState(null);

  const [registros, setRegistros] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: LIMIT_PADRAO,
    total: 0,
    total_pages: 0,
  });
  const [carregando, setCarregando] = useState(podeConsultar);
  const [exportando, setExportando] = useState(false);
  const [erro, setErro] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Ao trocar a unidade ativa no header, volta para a página 1 e sai da visão por usuário.
  const [unidadeAnteriorId, setUnidadeAnteriorId] = useState(unidadeAtivaId);
  if (unidadeAnteriorId !== unidadeAtivaId) {
    setUnidadeAnteriorId(unidadeAtivaId);
    setPage(1);
    setUsuarioFocado(null);
    setRascunho((prev) => ({ ...prev, usuario_id: '' }));
    setFiltros((prev) => (prev.usuario_id ? { ...prev, usuario_id: '' } : prev));
    setCarregando(podeConsultar);
    setErro('');
  }

  // Autores para o filtro: usuários da unidade ativa (GET /api/users já aplica o escopo).
  // Se a lista não carregar, o filtro volta a ser o campo numérico de ID.
  const [autores, setAutores] = useState(null);
  useEffect(() => {
    if (!podeConsultar) return undefined;
    let ativo = true;
    listUsers()
      .then((res) => {
        if (ativo) setAutores(ordenarAutores(res));
      })
      .catch(() => {
        if (ativo) setAutores(null);
      });
    return () => {
      ativo = false;
    };
  }, [podeConsultar, unidadeAtivaId]);

  const recarregar = useCallback(() => {
    setCarregando(true);
    setErro('');
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!podeConsultar) return undefined;
    let ativo = true;

    getAuditoria({
      ...filtros,
      page,
      limit: LIMIT_PADRAO,
    })
      .then((res) => {
        if (!ativo) return;
        setRegistros(res.data);
        setPagination(res.pagination);
        setErro('');
      })
      .catch((err) => {
        if (!ativo) return;
        setRegistros([]);
        setErro(err?.message || 'Não foi possível carregar o histórico de atividades.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [podeConsultar, filtros, page, unidadeAtivaId, reloadTick]);

  const handleAlterarCampo = (campo, valor) => {
    setErroFiltro('');
    setRascunho((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleAplicarFiltros = (event) => {
    event.preventDefault();
    if (rascunho.de && rascunho.ate && rascunho.de > rascunho.ate) {
      setErroFiltro('A data inicial não pode ser maior que a data final.');
      return;
    }
    setErroFiltro('');
    setCarregando(true);
    setErro('');
    setPage(1);
    if (!rascunho.usuario_id && usuarioFocado) {
      setUsuarioFocado(null);
    }
    setFiltros({ ...rascunho });
  };

  const handleLimparFiltros = useCallback(() => {
    setErroFiltro('');
    setUsuarioFocado(null);
    setRascunho(FILTROS_INICIAIS);
    setCarregando(true);
    setErro('');
    setPage(1);
    setFiltros(FILTROS_INICIAIS);
  }, []);

  const irParaPagina = useCallback((novaPagina) => {
    setCarregando(true);
    setErro('');
    setPage(novaPagina);
  }, []);

  const abrirVisaoUsuario = useCallback((item) => {
    if (item?.usuario_id == null) return;
    const idStr = String(item.usuario_id);
    setUsuarioFocado({
      id: item.usuario_id,
      nome: item.usuario_nome || `Usuário #${item.usuario_id}`,
      perfil: item.usuario_perfil ?? null,
    });
    setRascunho((prev) => ({ ...prev, usuario_id: idStr }));
    setFiltros((prev) => ({ ...prev, usuario_id: idStr }));
    setPage(1);
    setCarregando(true);
    setErro('');
    setTimeout(() => timelineHeadingRef.current?.focus(), 0);
  }, []);

  const voltarVisaoGeral = useCallback(() => {
    setUsuarioFocado(null);
    setRascunho((prev) => ({ ...prev, usuario_id: '' }));
    setFiltros((prev) => ({ ...prev, usuario_id: '' }));
    setPage(1);
    setCarregando(true);
    setErro('');
    setTimeout(() => headingRef.current?.focus(), 0);
  }, []);

  const handleExportarCsv = useCallback(async () => {
    setExportando(true);
    try {
      const blob = await exportarAuditoriaCsv(filtros);
      const sufixo = usuarioFocado
        ? `usuario-${usuarioFocado.id}`
        : filtros.de && filtros.ate
          ? `${filtros.de}-a-${filtros.ate}`
          : 'geral';
      dispararDownloadBlob(blob, `historico-atividades-${sufixo}.csv`);
      toast.success('Histórico exportado em CSV.');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível exportar o histórico em CSV.');
    } finally {
      setExportando(false);
    }
  }, [filtros, toast, usuarioFocado]);

  const colunas = useMemo(() => {
    const base = [
      {
        key: 'criado_em',
        header: 'Data e hora',
        className: 'trilha-auditoria__data',
        render: (item) =>
          item.criado_em_local ||
          formatDataHoraAuditoria(item.criado_em, item.unidade_timezone || timezone),
      },
    ];

    if (isAdmin) {
      base.push({
        key: 'unidade',
        header: 'Unidade',
        render: (item) =>
          item.unidade_codigo
            ? `${item.unidade_codigo} · ${item.unidade_nome ?? ''}`.trim()
            : item.unidade_id != null
              ? `#${item.unidade_id}`
              : 'Global',
      });
    }

    base.push(
      {
        key: 'usuario',
        header: 'Usuário',
        render: (item) => {
          const nome = item.usuario_nome || 'Sistema';
          if (item.usuario_id == null) {
            return <span className="trilha-auditoria__autor">{nome}</span>;
          }
          return (
            <div className="trilha-auditoria__autor-cell">
              <button
                type="button"
                className="trilha-auditoria__autor-btn"
                onClick={() => abrirVisaoUsuario(item)}
                aria-label={`Ver linha do tempo de ${nome}`}
              >
                {nome}
              </button>
              <span className="trilha-auditoria__autor-id">#{item.usuario_id}</span>
            </div>
          );
        },
      },
      {
        key: 'perfil',
        header: 'Perfil',
        render: (item) => renderPerfilBadge(item.usuario_perfil),
      },
      {
        key: 'acao',
        header: 'Ação',
        render: (item) => (
          <span className="trilha-auditoria__chip">{formatAcaoAuditoria(item.acao)}</span>
        ),
      },
      {
        key: 'entidade',
        header: 'Entidade',
        render: (item) => renderEntidade(item),
      },
      {
        key: 'resultado',
        header: 'Resultado',
        render: (item) => renderResultadoBadge(item.resultado),
      },
      {
        key: 'detalhes',
        header: 'Detalhes',
        className: 'trilha-auditoria__detalhes',
        render: (item) => formatResumoDetalhes(item.detalhes),
      },
    );

    return base;
  }, [abrirVisaoUsuario, isAdmin, timezone]);

  const gruposPorDia = useMemo(
    () => (usuarioFocado ? agruparAtividadesPorDia(registros, timezone) : []),
    [registros, timezone, usuarioFocado],
  );

  if (!podeConsultar) {
    return (
      <section className="trilha-auditoria" aria-labelledby="auditoria-titulo">
        <SectionHeader
          id="auditoria-titulo"
          title="Histórico de atividades"
          subtitle="Acesso restrito à Coordenação e à Administração."
        />
        <ErrorState
          title="Sem permissão para consultar o histórico"
          message="Seu perfil não tem acesso ao histórico de atividades do sistema."
        />
      </section>
    );
  }

  const temFiltrosAtivos = Object.values(filtros).some((v) => String(v).trim() !== '');
  const totalPages = pagination.total_pages || 0;

  return (
    <section className="trilha-auditoria" aria-labelledby="auditoria-titulo">
      <div className="trilha-auditoria__cabecalho" ref={headingRef} tabIndex={-1}>
        <SectionHeader
          id="auditoria-titulo"
          title="Histórico de atividades"
          subtitle={`Registro de ações dos usuários no sistema (horário no fuso ${timezone}).`}
        >
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportarCsv}
            loading={exportando}
          >
            Exportar CSV
          </Button>
        </SectionHeader>
      </div>

      {usuarioFocado && (
        <div
          className="trilha-auditoria__usuario-banner"
          role="region"
          aria-labelledby="auditoria-usuario-focado-titulo"
        >
          <div className="trilha-auditoria__usuario-banner-info">
            <h3
              id="auditoria-usuario-focado-titulo"
              ref={timelineHeadingRef}
              tabIndex={-1}
              className="trilha-auditoria__usuario-titulo"
            >
              Linha do tempo de {usuarioFocado.nome}
            </h3>
            <div className="trilha-auditoria__usuario-meta">
              {renderPerfilBadge(usuarioFocado.perfil)}
              <span className="trilha-auditoria__usuario-id">ID #{usuarioFocado.id}</span>
            </div>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={voltarVisaoGeral}>
            Voltar para visão geral
          </Button>
        </div>
      )}

      <form
        className="trilha-auditoria__filtros"
        onSubmit={handleAplicarFiltros}
        aria-label="Filtros do histórico de atividades"
      >
        <div className="trilha-auditoria__filtros-grid">
          <div className="trilha-auditoria__campo">
            <label htmlFor="auditoria-de" className="trilha-auditoria__label">
              De
            </label>
            <input
              id="auditoria-de"
              type="date"
              className="trilha-auditoria__input"
              value={rascunho.de}
              onChange={(e) => handleAlterarCampo('de', e.target.value)}
            />
          </div>

          <div className="trilha-auditoria__campo">
            <label htmlFor="auditoria-ate" className="trilha-auditoria__label">
              Até
            </label>
            <input
              id="auditoria-ate"
              type="date"
              className="trilha-auditoria__input"
              value={rascunho.ate}
              onChange={(e) => handleAlterarCampo('ate', e.target.value)}
            />
          </div>

          <div className="trilha-auditoria__campo">
            <label htmlFor="auditoria-acao" className="trilha-auditoria__label">
              Ação
            </label>
            <select
              id="auditoria-acao"
              className="trilha-auditoria__input"
              value={rascunho.acao}
              onChange={(e) => handleAlterarCampo('acao', e.target.value)}
            >
              <option value="">Todas as ações</option>
              {OPCOES_ACAO.map(([codigo, rotulo]) => (
                <option key={codigo} value={codigo}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="trilha-auditoria__campo">
            <label htmlFor="auditoria-entidade" className="trilha-auditoria__label">
              Entidade
            </label>
            <select
              id="auditoria-entidade"
              className="trilha-auditoria__input"
              value={rascunho.entidade}
              onChange={(e) => handleAlterarCampo('entidade', e.target.value)}
            >
              <option value="">Todas as entidades</option>
              {OPCOES_ENTIDADE.map(([codigo, rotulo]) => (
                <option key={codigo} value={codigo}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="trilha-auditoria__campo">
            <label htmlFor="auditoria-resultado" className="trilha-auditoria__label">
              Resultado
            </label>
            <select
              id="auditoria-resultado"
              className="trilha-auditoria__input"
              value={rascunho.resultado}
              onChange={(e) => handleAlterarCampo('resultado', e.target.value)}
            >
              <option value="">Todos os resultados</option>
              {OPCOES_RESULTADO.map(([codigo, rotulo]) => (
                <option key={codigo} value={codigo}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>

          <div className="trilha-auditoria__campo">
            <label htmlFor="auditoria-usuario" className="trilha-auditoria__label">
              {autores ? 'Autor' : 'ID do autor'}
            </label>
            {autores ? (
              <select
                id="auditoria-usuario"
                className="trilha-auditoria__input"
                value={rascunho.usuario_id}
                onChange={(e) => handleAlterarCampo('usuario_id', e.target.value)}
              >
                <option value="">Todos os autores</option>
                {autores.map((autor) => (
                  <option key={autor.id} value={autor.id}>
                    {PERFIL_LABEL[autor.perfil]
                      ? `${autor.nome} (${PERFIL_LABEL[autor.perfil]})`
                      : autor.nome}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="auditoria-usuario"
                type="number"
                min="1"
                step="1"
                placeholder="Ex.: 1"
                className="trilha-auditoria__input"
                value={rascunho.usuario_id}
                onChange={(e) => handleAlterarCampo('usuario_id', e.target.value)}
              />
            )}
          </div>
        </div>

        {erroFiltro && (
          <p className="trilha-auditoria__erro-filtro" role="alert">
            {erroFiltro}
          </p>
        )}

        <div className="trilha-auditoria__filtros-acoes">
          <Button type="submit" variant="primary" size="sm">
            Filtrar
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleLimparFiltros}
            disabled={!temFiltrosAtivos && !Object.values(rascunho).some(Boolean)}
          >
            Limpar
          </Button>
        </div>
      </form>

      {carregando ? (
        <LoadingState label="Carregando histórico de atividades..." count={4} />
      ) : erro ? (
        <ErrorState
          title="Não foi possível carregar o histórico de atividades"
          message={erro}
          onRetry={recarregar}
        />
      ) : usuarioFocado ? (
        gruposPorDia.length === 0 ? (
          <EmptyState
            title="Nenhuma atividade encontrada para este usuário"
            action={
              <Button variant="secondary" size="sm" onClick={voltarVisaoGeral}>
                Voltar para visão geral
              </Button>
            }
          >
            Ajuste o período ou os filtros para consultar outras ações.
          </EmptyState>
        ) : (
          <>
            <div className="trilha-auditoria__timeline" aria-label="Linha do tempo de atividades">
              {gruposPorDia.map((grupo) => (
                <section
                  key={grupo.dia}
                  className="trilha-auditoria__timeline-dia"
                  aria-label={`Atividades de ${grupo.dia}`}
                >
                  <h4 className="trilha-auditoria__timeline-data">{grupo.dia}</h4>
                  <ol className="trilha-auditoria__timeline-lista">
                    {grupo.itens.map((item) => {
                      const zone = item.unidade_timezone || timezone;
                      const detalhes = formatResumoDetalhes(item.detalhes);
                      return (
                        <li key={item.id} className="trilha-auditoria__timeline-item">
                          <span className="trilha-auditoria__timeline-hora">
                            {formatHoraAuditoria(item.criado_em, zone)}
                          </span>
                          <div className="trilha-auditoria__timeline-conteudo">
                            <div className="trilha-auditoria__timeline-topo">
                              <span className="trilha-auditoria__chip">
                                {formatAcaoAuditoria(item.acao)}
                              </span>
                              {renderResultadoBadge(item.resultado)}
                              <span className="trilha-auditoria__timeline-entidade">
                                {renderEntidade(item)}
                              </span>
                            </div>
                            {detalhes !== '—' && (
                              <p className="trilha-auditoria__timeline-detalhes">{detalhes}</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>

            {totalPages > 1 && (
              <nav className="trilha-auditoria__paginacao" aria-label="Paginação da linha do tempo">
                <p className="trilha-auditoria__paginacao-info">
                  Página <strong>{pagination.page}</strong> de <strong>{totalPages}</strong> (
                  {pagination.total} {pagination.total === 1 ? 'registro' : 'registros'})
                </p>
                <div className="trilha-auditoria__paginacao-botoes">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => irParaPagina(page - 1)}
                    disabled={page <= 1}
                  >
                    Anterior
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => irParaPagina(page + 1)}
                    disabled={page >= totalPages}
                  >
                    Próxima
                  </Button>
                </div>
              </nav>
            )}
          </>
        )
      ) : (
        <DataTable
          columns={colunas}
          data={registros}
          rowKey="id"
          caption="Registros do histórico de atividades"
          ariaLabel="Tabela do histórico de atividades"
          emptyTitle="Nenhuma atividade encontrada"
          emptyDescription={
            temFiltrosAtivos
              ? 'Tente ajustar o período ou os filtros selecionados.'
              : 'As ações dos usuários aparecerão aqui conforme forem realizadas.'
          }
          emptyAction={
            temFiltrosAtivos ? (
              <Button variant="secondary" size="sm" onClick={handleLimparFiltros}>
                Limpar filtros
              </Button>
            ) : null
          }
          pagination={{
            page: pagination.page,
            pageSize: pagination.limit || LIMIT_PADRAO,
            totalItems: pagination.total,
            onPageChange: irParaPagina,
          }}
        />
      )}
    </section>
  );
}
