import { useCallback, useEffect, useState } from 'react';
import {
  ACOES_AUDITORIA,
  ENTIDADES_AUDITORIA,
  formatAcaoAuditoria,
  formatDataHoraAuditoria,
  formatEntidadeAuditoria,
  formatResumoDetalhes,
  getAuditoria,
} from '@/entities/auditoria';
import { PERFIL_LABEL, PERFIS, listUsers, useSession } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import './TrilhaAuditoria.css';

const FILTROS_INICIAIS = Object.freeze({
  de: '',
  ate: '',
  acao: '',
  entidade: '',
  usuario_id: '',
});

const LIMIT_PADRAO = 20;

const OPCOES_ACAO = Object.entries(ACOES_AUDITORIA);
const OPCOES_ENTIDADE = Object.entries(ENTIDADES_AUDITORIA);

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

export function TrilhaAuditoria() {
  const { user } = useSession();
  const isAdmin = user?.perfil === PERFIS.ADMIN;
  const unidadeAtivaId = user?.unidade?.id ?? user?.unidade_id ?? null;
  const timezone = resolverTimezoneUnidade(user);

  const [rascunho, setRascunho] = useState(FILTROS_INICIAIS);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [erroFiltro, setErroFiltro] = useState('');
  const [page, setPage] = useState(1);

  const [registros, setRegistros] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: LIMIT_PADRAO,
    total: 0,
    total_pages: 0,
  });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  // Ao trocar a unidade ativa no header, volta para a página 1: a página atual pode não
  // existir na outra unidade (ex.: estar na página 5 e a nova unidade ter só 2 páginas).
  // O autor escolhido também sai do filtro, porque a lista de usuários é da unidade.
  const [unidadeAnteriorId, setUnidadeAnteriorId] = useState(unidadeAtivaId);
  if (unidadeAnteriorId !== unidadeAtivaId) {
    setUnidadeAnteriorId(unidadeAtivaId);
    setPage(1);
    setRascunho((prev) => ({ ...prev, usuario_id: '' }));
    setFiltros((prev) => (prev.usuario_id ? { ...prev, usuario_id: '' } : prev));
    setCarregando(true);
    setErro('');
  }

  // Autores para o filtro: usuários da unidade ativa (GET /api/users já aplica o escopo).
  // Se a lista não carregar, o filtro volta a ser o campo numérico de ID.
  const [autores, setAutores] = useState(null);
  useEffect(() => {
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
  }, [unidadeAtivaId]);

  const recarregar = useCallback(() => {
    setCarregando(true);
    setErro('');
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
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
        setErro(err?.message || 'Não foi possível carregar a trilha de auditoria.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [filtros, page, unidadeAtivaId, reloadTick]);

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
    setFiltros({ ...rascunho });
  };

  const handleLimparFiltros = () => {
    setErroFiltro('');
    setRascunho(FILTROS_INICIAIS);
    setCarregando(true);
    setErro('');
    setPage(1);
    setFiltros(FILTROS_INICIAIS);
  };

  const irParaPagina = (novaPagina) => {
    setCarregando(true);
    setErro('');
    setPage(novaPagina);
  };

  const temFiltrosAtivos = Object.values(filtros).some((v) => String(v).trim() !== '');
  const totalPages = pagination.total_pages || 0;

  return (
    <section className="trilha-auditoria" aria-labelledby="auditoria-titulo">
      <SectionHeader
        id="auditoria-titulo"
        title="Auditoria"
        subtitle={`Registro das ações administrativas e operacionais críticas (horário no fuso ${timezone}).`}
      />

      <form
        className="trilha-auditoria__filtros"
        onSubmit={handleAplicarFiltros}
        aria-label="Filtros da trilha de auditoria"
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
        <LoadingState label="Carregando trilha de auditoria..." count={4} />
      ) : erro ? (
        <ErrorState
          title="Não foi possível carregar a auditoria"
          message={erro}
          onRetry={recarregar}
        />
      ) : registros.length === 0 ? (
        <EmptyState
          title="Nenhum registro de auditoria encontrado"
          action={
            temFiltrosAtivos ? (
              <Button variant="secondary" size="sm" onClick={handleLimparFiltros}>
                Limpar filtros
              </Button>
            ) : null
          }
        >
          {temFiltrosAtivos
            ? 'Tente ajustar o período ou os filtros selecionados.'
            : 'As ações administrativas aparecerão aqui conforme forem realizadas.'}
        </EmptyState>
      ) : (
        <>
          <div className="trilha-auditoria__table-wrapper">
            <table className="trilha-auditoria__table">
              <caption className="sr-only">Registros da trilha de auditoria</caption>
              <thead>
                <tr>
                  <th scope="col">Data e hora</th>
                  {isAdmin && <th scope="col">Unidade</th>}
                  <th scope="col">Autor</th>
                  <th scope="col">Ação</th>
                  <th scope="col">Entidade</th>
                  <th scope="col">Detalhes</th>
                </tr>
              </thead>
              <tbody>
                {registros.map((item) => (
                  <tr key={item.id}>
                    <td className="trilha-auditoria__data">
                      {formatDataHoraAuditoria(item.criado_em, timezone)}
                    </td>
                    {isAdmin && (
                      <td>
                        {item.unidade_codigo
                          ? `${item.unidade_codigo} · ${item.unidade_nome ?? ''}`.trim()
                          : item.unidade_id != null
                            ? `#${item.unidade_id}`
                            : 'Global'}
                      </td>
                    )}
                    <td>
                      <span className="trilha-auditoria__autor">
                        {item.usuario_nome || 'Sistema'}
                      </span>
                      {item.usuario_id != null && (
                        <span className="trilha-auditoria__autor-id">#{item.usuario_id}</span>
                      )}
                    </td>
                    <td>
                      <span className="trilha-auditoria__chip">
                        {formatAcaoAuditoria(item.acao)}
                      </span>
                    </td>
                    <td>{formatEntidadeAuditoria(item.entidade, item.entidade_id)}</td>
                    <td className="trilha-auditoria__detalhes">
                      {formatResumoDetalhes(item.detalhes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <nav className="trilha-auditoria__paginacao" aria-label="Paginação da auditoria">
            <p className="trilha-auditoria__paginacao-info">
              Página <strong>{pagination.page}</strong> de{' '}
              <strong>{Math.max(totalPages, 1)}</strong> ({pagination.total}{' '}
              {pagination.total === 1 ? 'registro' : 'registros'})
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
                disabled={totalPages <= 1 || page >= totalPages}
              >
                Próxima
              </Button>
            </div>
          </nav>
        </>
      )}
    </section>
  );
}
