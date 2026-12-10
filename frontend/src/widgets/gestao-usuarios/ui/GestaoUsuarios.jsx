import { useEffect, useMemo, useRef, useState } from 'react';
import { getAreas } from '@/entities/area';
import {
  deactivateUser,
  listUsers,
  PERFIL_LABEL,
  reactivateUser,
  useSession,
} from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import { criarLookupAreas } from './areas.js';
import { ImportarUsuariosModal } from './ImportarUsuariosModal.jsx';
import { SenhaTemporariaModal } from './SenhaTemporariaModal.jsx';
import { UsuarioModal } from './UsuarioModal.jsx';
import './GestaoUsuarios.css';

const FILTROS_PERFIL = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'DOCENTE', label: 'Docente' },
  { value: 'TECNICO', label: 'Técnico' },
  { value: 'COORDENACAO', label: 'Coordenação' },
];

const FILTROS_SITUACAO = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'ATIVOS', label: 'Ativos' },
  { value: 'INATIVOS', label: 'Inativos' },
];

function getAreaChipClass(area) {
  const codigo = area?.codigo?.toLowerCase();
  return codigo ? `gestao-usuarios__chip--${codigo}` : '';
}

export function GestaoUsuarios() {
  const { user: currentUser } = useSession();
  const toast = useToast();

  const [usuarios, setUsuarios] = useState(null);
  const [loadingInicial, setLoadingInicial] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);

  // Áreas vindas de getAreas(); se falhar, o cadastro de Técnico avisa (sem ids supostos)
  const [areas, setAreas] = useState([]);
  const [areasErro, setAreasErro] = useState(false);
  const { getArea, formatArea } = useMemo(() => criarLookupAreas(areas), [areas]);

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroPerfil, setFiltroPerfil] = useState('TODOS');
  const [filtroSituacao, setFiltroSituacao] = useState('ATIVOS');

  // Modais
  const [modalUsuarioAberto, setModalUsuarioAberto] = useState(false);
  const [modalImportarAberto, setModalImportarAberto] = useState(false);
  const [usuarioEmEdicao, setUsuarioEmEdicao] = useState(null);

  const [tempPasswordModal, setTempPasswordModal] = useState({
    open: false,
    tempPassword: '',
    email: '',
  });

  const [usuarioParaDesativar, setUsuarioParaDesativar] = useState(null);
  const [desativando, setDesativando] = useState(false);
  const [usuarioParaReativar, setUsuarioParaReativar] = useState(null);
  const [reativando, setReativando] = useState(false);
  const [focoAposDesativar, setFocoAposDesativar] = useState(null);

  const buscaInputRef = useRef(null);
  const listaContainerRef = useRef(null);
  const editButtonsTableRef = useRef({});
  const editButtonsCardRef = useRef({});

  useEffect(() => {
    let cancelado = false;

    getAreas()
      .then((lista) => {
        if (cancelado) return;
        if (Array.isArray(lista) && lista.length > 0) {
          setAreas(lista);
          setAreasErro(false);
        } else {
          setAreasErro(true);
        }
      })
      .catch(() => {
        if (!cancelado) setAreasErro(true);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    if (!focoAposDesativar) return;

    const id = focoAposDesativar;

    const timer = setTimeout(() => {
      setFocoAposDesativar(null);
      const tableBtn = editButtonsTableRef.current[id];
      const cardBtn = editButtonsCardRef.current[id];

      const isMobile =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(max-width: 768px)').matches;

      let target = null;

      if (isMobile) {
        if (
          cardBtn &&
          document.contains(cardBtn) &&
          (cardBtn.offsetParent !== null || cardBtn.getClientRects().length > 0)
        ) {
          target = cardBtn;
        }
      } else {
        if (
          tableBtn &&
          document.contains(tableBtn) &&
          (tableBtn.offsetParent !== null || tableBtn.getClientRects().length > 0)
        ) {
          target = tableBtn;
        }
      }

      if (!target) {
        if (
          tableBtn &&
          document.contains(tableBtn) &&
          (tableBtn.offsetParent !== null || !isMobile)
        ) {
          target = tableBtn;
        } else if (
          cardBtn &&
          document.contains(cardBtn) &&
          (cardBtn.offsetParent !== null || isMobile)
        ) {
          target = cardBtn;
        }
      }

      // Se o usuário foi filtrado da tela (ex.: filtro padrão "Ativos") ou o botão não existe mais,
      // direciona o foco para o contêiner da lista (tabIndex -1 e aria-label) ou para o campo de busca
      if (!target || !document.contains(target)) {
        if (listaContainerRef.current && document.contains(listaContainerRef.current)) {
          target = listaContainerRef.current;
        } else if (buscaInputRef.current && document.contains(buscaInputRef.current)) {
          target = buscaInputRef.current;
        }
      }

      target?.focus();
    }, 0);

    return () => clearTimeout(timer);
  }, [focoAposDesativar]);

  useEffect(() => {
    let ativo = true;

    listUsers()
      .then((res) => {
        if (!ativo) return;
        const lista = Array.isArray(res) ? res : (res?.data ?? []);
        setUsuarios(lista);
        setErro(null);
      })
      .catch((error) => {
        if (!ativo) return;
        setErro(error?.message || 'Não foi possível carregar a lista de usuários.');
      })
      .finally(() => {
        if (!ativo) return;
        setLoadingInicial(false);
        setAtualizando(false);
      });

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  function recarregar({ inicial = false } = {}) {
    if (inicial || usuarios === null) {
      setLoadingInicial(true);
    } else {
      setAtualizando(true);
    }
    setTentativa((prev) => prev + 1);
  }

  const usuariosFiltrados = useMemo(() => {
    if (!usuarios) return [];

    return usuarios.filter((u) => {
      // Filtro de busca por nome ou e-mail
      if (busca.trim()) {
        const termo = busca.trim().toLowerCase();
        const nomeMatch = u.nome?.toLowerCase().includes(termo);
        const emailMatch = u.email?.toLowerCase().includes(termo);
        if (!nomeMatch && !emailMatch) return false;
      }

      // Filtro de perfil
      if (filtroPerfil !== 'TODOS' && u.perfil !== filtroPerfil) {
        return false;
      }

      // Filtro de situação
      if (filtroSituacao === 'ATIVOS' && !u.ativo) return false;
      if (filtroSituacao === 'INATIVOS' && u.ativo) return false;

      return true;
    });
  }, [usuarios, busca, filtroPerfil, filtroSituacao]);

  function handleNovoUsuario() {
    setUsuarioEmEdicao(null);
    setModalUsuarioAberto(true);
  }

  function handleEditar(usuario) {
    setUsuarioEmEdicao(usuario);
    setModalUsuarioAberto(true);
  }

  function handleSucessoUsuario(resultado) {
    recarregar();
    if (resultado?.tempPassword) {
      setTempPasswordModal({
        open: true,
        tempPassword: resultado.tempPassword,
        email: resultado.data?.email || '',
      });
    }
  }

  async function handleConfirmarDesativacao() {
    if (!usuarioParaDesativar) return;

    const idDesativado = usuarioParaDesativar.id;

    setDesativando(true);
    try {
      await deactivateUser(idDesativado);
      toast.success('Usuário desativado com sucesso!');

      // Atualiza localmente para a lista continuar na tela sem piscar ou unmount
      setUsuarios((prev) =>
        prev ? prev.map((u) => (u.id === idDesativado ? { ...u, ativo: false } : u)) : prev,
      );

      setUsuarioParaDesativar(null);
      setFocoAposDesativar(idDesativado);

      recarregar();
    } catch (error) {
      toast.error(error?.message || 'Não foi possível desativar o usuário.');
    } finally {
      setDesativando(false);
    }
  }

  async function handleConfirmarReativacao() {
    if (!usuarioParaReativar) return;

    const idReativado = usuarioParaReativar.id;

    setReativando(true);
    try {
      await reactivateUser(idReativado);
      toast.success('Usuário reativado com sucesso!');

      setUsuarios((prev) =>
        prev ? prev.map((u) => (u.id === idReativado ? { ...u, ativo: true } : u)) : prev,
      );

      setUsuarioParaReativar(null);
      setFocoAposDesativar(idReativado);

      recarregar();
    } catch (error) {
      toast.error(error?.message || 'Não foi possível reativar o usuário.');
    } finally {
      setReativando(false);
    }
  }

  return (
    <section className="gestao-usuarios" aria-labelledby="titulo-gestao-usuarios">
      <SectionHeader
        id="titulo-gestao-usuarios"
        title="Usuários"
        subtitle="Cadastre novos membros e acompanhe as permissões de acesso"
      >
        <div className="gestao-usuarios__acoes-header">
          <Button variant="secondary" onClick={() => setModalImportarAberto(true)}>
            Importar CSV
          </Button>
          <Button variant="primary" onClick={handleNovoUsuario}>
            + Novo usuário
          </Button>
        </div>
      </SectionHeader>

      <div className="gestao-usuarios__filtros">
        <div className="gestao-usuarios__busca">
          <label htmlFor="busca-usuario" className="sr-only">
            Buscar usuário por nome ou e-mail
          </label>
          <input
            id="busca-usuario"
            ref={buscaInputRef}
            type="search"
            className="gestao-usuarios__busca-input"
            placeholder="Buscar por nome ou e-mail..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="gestao-usuarios__segmentos">
          <div className="gestao-usuarios__segmento-item">
            <SegmentedControl
              ariaLabel="Filtrar por perfil"
              options={FILTROS_PERFIL}
              value={filtroPerfil}
              onChange={setFiltroPerfil}
            />
          </div>
          <div className="gestao-usuarios__segmento-item">
            <SegmentedControl
              ariaLabel="Filtrar por situação"
              options={FILTROS_SITUACAO}
              value={filtroSituacao}
              onChange={setFiltroSituacao}
            />
          </div>
        </div>
      </div>

      {loadingInicial && usuarios === null && (
        <LoadingState label="Carregando usuários..." count={4} />
      )}

      {!loadingInicial && erro && usuarios === null && (
        <ErrorState
          title="Erro ao carregar usuários"
          message={erro}
          onRetry={() => recarregar({ inicial: true })}
        />
      )}

      {!loadingInicial && !erro && usuarios && usuarios.length === 0 && (
        <EmptyState title="Nenhum usuário cadastrado">
          Clique no botão &quot;+ Novo usuário&quot; acima para adicionar o primeiro usuário.
        </EmptyState>
      )}

      {!loadingInicial &&
        !erro &&
        usuarios &&
        usuarios.length > 0 &&
        usuariosFiltrados.length === 0 && (
          <EmptyState title="Nenhum usuário encontrado">
            Tente alterar os termos da busca ou os filtros de perfil e situação.
          </EmptyState>
        )}

      {usuarios && usuariosFiltrados.length > 0 && (
        <div
          ref={listaContainerRef}
          tabIndex={-1}
          role="region"
          aria-label="Lista de usuários"
          className="gestao-usuarios__conteudo"
          aria-busy={atualizando}
        >
          {/* Tabela Semântica para Desktop */}
          <div
            className="gestao-usuarios__table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Tabela de usuários"
          >
            <table className="gestao-usuarios__table">
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">Perfil</th>
                  <th scope="col">Área</th>
                  <th scope="col">Situação</th>
                  <th scope="col" className="gestao-usuarios__col-acoes">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {usuariosFiltrados.map((u) => {
                  const isCurrent = currentUser?.id === u.id;
                  const isInactive = !u.ativo;
                  const isAnonymized = Boolean(
                    u.anonimizado || u.anonimizado_em || u.email?.endsWith('@anon.serlabs.local'),
                  );

                  return (
                    <tr
                      key={u.id}
                      className={isInactive ? 'gestao-usuarios__tr--inativo' : undefined}
                    >
                      <td className="gestao-usuarios__td-nome">
                        <strong>{u.nome}</strong>
                        {u.matricula && (
                          <span className="gestao-usuarios__matricula">
                            Matrícula: {u.matricula}
                          </span>
                        )}
                      </td>
                      <td className="gestao-usuarios__td-email">{u.email}</td>
                      <td>
                        <span className="gestao-usuarios__chip gestao-usuarios__chip--perfil">
                          {PERFIL_LABEL[u.perfil] ?? u.perfil ?? '—'}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`gestao-usuarios__chip ${getAreaChipClass(getArea(u.area_id))}`.trim()}
                        >
                          {formatArea(u.area_id)}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`gestao-usuarios__chip ${
                            u.ativo
                              ? 'gestao-usuarios__chip--ativo'
                              : 'gestao-usuarios__chip--inativo'
                          }`}
                        >
                          {u.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="gestao-usuarios__col-acoes">
                        <div className="gestao-usuarios__acoes-linha">
                          <Button
                            ref={(el) => {
                              if (el) editButtonsTableRef.current[u.id] = el;
                              else delete editButtonsTableRef.current[u.id];
                            }}
                            variant="outline"
                            size="sm"
                            disabled={isAnonymized}
                            onClick={() => handleEditar(u)}
                            title={
                              isAnonymized
                                ? 'Conta anonimizada pela LGPD não pode ser editada'
                                : `Editar ${u.nome}`
                            }
                            aria-label={
                              isAnonymized
                                ? `Conta anonimizada pela LGPD não pode ser editada: ${u.nome}`
                                : `Editar ${u.nome}`
                            }
                          >
                            Editar
                          </Button>
                          {isInactive && !isAnonymized ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setUsuarioParaReativar(u)}
                              title={`Reativar ${u.nome}`}
                              aria-label={`Reativar ${u.nome}`}
                            >
                              Reativar
                            </Button>
                          ) : (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={isCurrent || isInactive}
                              onClick={() => setUsuarioParaDesativar(u)}
                              title={
                                isCurrent
                                  ? 'Você não pode desativar a própria conta'
                                  : isAnonymized
                                    ? 'Conta anonimizada pela LGPD não pode ser reativada'
                                    : isInactive
                                      ? 'Usuário já está desativado'
                                      : `Desativar ${u.nome}`
                              }
                              aria-label={
                                isCurrent
                                  ? 'Você não pode desativar a própria conta'
                                  : isAnonymized
                                    ? `Conta anonimizada pela LGPD: ${u.nome}`
                                    : isInactive
                                      ? `Usuário já está desativado: ${u.nome}`
                                      : `Desativar ${u.nome}`
                              }
                            >
                              Desativar
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards para Mobile */}
          <div className="gestao-usuarios__cards-mobile">
            {usuariosFiltrados.map((u) => {
              const isCurrent = currentUser?.id === u.id;
              const isInactive = !u.ativo;
              const isAnonymized = Boolean(
                u.anonimizado || u.anonimizado_em || u.email?.endsWith('@anon.serlabs.local'),
              );

              return (
                <article
                  key={`card-${u.id}`}
                  className={`gestao-usuarios__card ${
                    isInactive ? 'gestao-usuarios__card--inativo' : ''
                  }`}
                >
                  <div className="gestao-usuarios__card-header">
                    <div>
                      <h3 className="gestao-usuarios__card-title">{u.nome}</h3>
                      <p className="gestao-usuarios__card-email">{u.email}</p>
                    </div>
                    <span
                      className={`gestao-usuarios__chip ${
                        u.ativo ? 'gestao-usuarios__chip--ativo' : 'gestao-usuarios__chip--inativo'
                      }`}
                    >
                      {u.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  <div className="gestao-usuarios__card-details">
                    <div>
                      <span className="gestao-usuarios__card-label">Perfil:</span>{' '}
                      <span className="gestao-usuarios__chip gestao-usuarios__chip--perfil">
                        {PERFIL_LABEL[u.perfil] ?? u.perfil ?? '—'}
                      </span>
                    </div>
                    <div>
                      <span className="gestao-usuarios__card-label">Área:</span>{' '}
                      <span>{formatArea(u.area_id)}</span>
                    </div>
                    {u.matricula && (
                      <div>
                        <span className="gestao-usuarios__card-label">Matrícula:</span>{' '}
                        <span>{u.matricula}</span>
                      </div>
                    )}
                  </div>

                  <div className="gestao-usuarios__card-actions">
                    <Button
                      ref={(el) => {
                        if (el) editButtonsCardRef.current[u.id] = el;
                        else delete editButtonsCardRef.current[u.id];
                      }}
                      variant="outline"
                      size="sm"
                      disabled={isAnonymized}
                      onClick={() => handleEditar(u)}
                      title={
                        isAnonymized
                          ? 'Conta anonimizada pela LGPD não pode ser editada'
                          : `Editar ${u.nome}`
                      }
                      aria-label={
                        isAnonymized
                          ? `Conta anonimizada pela LGPD não pode ser editada: ${u.nome}`
                          : `Editar ${u.nome}`
                      }
                    >
                      Editar
                    </Button>
                    {isInactive && !isAnonymized ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setUsuarioParaReativar(u)}
                        title={`Reativar ${u.nome}`}
                        aria-label={`Reativar ${u.nome}`}
                      >
                        Reativar
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isCurrent || isInactive}
                        onClick={() => setUsuarioParaDesativar(u)}
                        title={
                          isCurrent
                            ? 'Você não pode desativar a própria conta'
                            : isAnonymized
                              ? 'Conta anonimizada pela LGPD não pode ser reativada'
                              : isInactive
                                ? 'Usuário já está desativado'
                                : `Desativar ${u.nome}`
                        }
                        aria-label={
                          isCurrent
                            ? 'Você não pode desativar a própria conta'
                            : isAnonymized
                              ? `Conta anonimizada pela LGPD: ${u.nome}`
                              : isInactive
                                ? `Usuário já está desativado: ${u.nome}`
                                : `Desativar ${u.nome}`
                        }
                      >
                        Desativar
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Criar / Editar Usuário */}
      <UsuarioModal
        open={modalUsuarioAberto}
        onClose={() => setModalUsuarioAberto(false)}
        usuario={usuarioEmEdicao}
        areas={areas}
        areasErro={areasErro}
        onSuccess={handleSucessoUsuario}
      />

      {/* Modal Senha Temporária */}
      <SenhaTemporariaModal
        open={tempPasswordModal.open}
        onClose={() => setTempPasswordModal({ open: false, tempPassword: '', email: '' })}
        tempPassword={tempPasswordModal.tempPassword}
        email={tempPasswordModal.email}
      />

      {/* Modal Importar CSV */}
      <ImportarUsuariosModal
        open={modalImportarAberto}
        onClose={() => setModalImportarAberto(false)}
        onSuccess={() => recarregar()}
      />

      {/* Dialog Desativar */}
      <ConfirmDialog
        open={Boolean(usuarioParaDesativar)}
        title="Desativar usuário"
        message={
          usuarioParaDesativar
            ? `Tem certeza que deseja desativar o usuário "${usuarioParaDesativar.nome}" (${usuarioParaDesativar.email})? Ele perderá imediatamente o acesso ao sistema.`
            : ''
        }
        confirmLabel="Desativar"
        cancelLabel="Cancelar"
        variant="danger"
        loading={desativando}
        onConfirm={handleConfirmarDesativacao}
        onCancel={() => setUsuarioParaDesativar(null)}
      />

      {/* Dialog Reativar */}
      <ConfirmDialog
        open={Boolean(usuarioParaReativar)}
        title="Reativar usuário"
        message={
          usuarioParaReativar
            ? `Tem certeza que deseja reativar o usuário "${usuarioParaReativar.nome}" (${usuarioParaReativar.email})? Ele voltará a ter acesso ao sistema.`
            : ''
        }
        confirmLabel="Reativar"
        cancelLabel="Cancelar"
        loading={reativando}
        onConfirm={handleConfirmarReativacao}
        onCancel={() => setUsuarioParaReativar(null)}
      />
    </section>
  );
}
