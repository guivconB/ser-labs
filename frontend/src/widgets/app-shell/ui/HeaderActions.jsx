import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERFIL_LABEL, PERMISSOES, hasPermission, useSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { useTrocas } from '../model/useTrocas.js';
import { useNotificacoes } from '../model/useNotificacoes.js';
import { NotificacoesLista } from './NotificacoesLista.jsx';
import { TrocasNotificacoes } from './TrocasNotificacoes.jsx';

function getInitials(nome = '') {
  const parts = String(nome).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function HeaderActions() {
  const { user, signOut, switchUnit } = useSession();
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(null); // 'info' | 'mensagens' | 'notificacoes' | 'perfil' | null
  const containerRef = useRef(null);
  // Pedidos de troca de horário entram no sino do Docente (a API de trocas é só dele)
  const ehDocente = user?.perfil === 'DOCENTE';
  const unidades = Array.isArray(user?.unidades) ? user.unidades : [];
  const activeUnit =
    user?.unidade ??
    unidades.find((u) => Number(u.id) === Number(user?.unidade_id)) ??
    unidades[0] ??
    null;
  const trocas = useTrocas(ehDocente, activeUnit?.id);
  const notificacoes = useNotificacoes(Boolean(user), activeUnit?.id);

  const toggleMenu = (menuName) => {
    if (menuName === 'notificacoes' && openMenu !== 'notificacoes') {
      if (ehDocente) trocas.recarregar();
      notificacoes.recarregar();
    }
    setOpenMenu((prev) => (prev === menuName ? null : menuName));
  };

  async function handleSelecionarNotificacao(item) {
    if (!item.lida) {
      await notificacoes.marcarComoLida(item.id).catch(() => {});
    }
    if (item.link) {
      setOpenMenu(null);
      navigate(item.link);
    }
  }

  useEffect(() => {
    if (!openMenu) return undefined;

    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  if (!user) return null;

  const canVerMensagens = hasPermission(user.perfil, PERMISSOES.VER_MENSAGENS);
  const canVerNotificacoes = hasPermission(user.perfil, PERMISSOES.VER_NOTIFICACOES);
  const canVerConfiguracoes = hasPermission(user.perfil, PERMISSOES.VER_CONFIGURACOES);
  const perfilLabel = PERFIL_LABEL[user.perfil] ?? user.perfil;

  const abrirMinhaConta = () => {
    setOpenMenu(null);
    navigate(ROUTES.MINHA_CONTA);
  };

  const totalNotificacoesBadge = (ehDocente ? trocas.totalPendentes : 0) + notificacoes.naoLidas;
  const bellAriaLabel =
    ehDocente && trocas.totalPendentes > 0 && notificacoes.naoLidas === 0
      ? `Notificações (${trocas.totalPendentes} ${trocas.totalPendentes === 1 ? 'pedido' : 'pedidos'} de troca)`
      : totalNotificacoesBadge > 0
        ? `Notificações (${totalNotificacoesBadge} não ${totalNotificacoesBadge === 1 ? 'lida' : 'lidas'})`
        : 'Notificações';

  return (
    <div className="app-shell__actions" ref={containerRef}>
      {/* Seletor ou Indicador de Unidade */}
      {unidades.length > 1 ? (
        <div className="app-shell__unit-wrapper" data-tour="header-unidade">
          <label htmlFor="header-unit-select" className="sr-only">
            Unidade ativa
          </label>
          <select
            id="header-unit-select"
            aria-label="Unidade ativa"
            className="app-shell__unit-select"
            value={activeUnit?.id ?? user.unidade_id ?? ''}
            onChange={(event) => switchUnit?.(Number(event.target.value))}
          >
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.codigo ? `${u.codigo} · ${u.nome}` : u.nome}
              </option>
            ))}
          </select>
        </div>
      ) : activeUnit ? (
        <span
          className="app-shell__unit-badge"
          data-tour="header-unidade"
          title={`${activeUnit.nome}${activeUnit.cidade ? ` (${activeUnit.cidade}/${activeUnit.uf})` : ''}`}
        >
          {activeUnit.codigo ? `${activeUnit.codigo} · ${activeUnit.nome}` : activeUnit.nome}
        </span>
      ) : null}

      {/* Ícone de Informações */}
      <div className="app-shell__action-wrapper">
        <button
          type="button"
          className="app-shell__icon-btn"
          aria-label="Informações"
          aria-expanded={openMenu === 'info'}
          aria-haspopup="dialog"
          onClick={() => toggleMenu('info')}
          title="Informações do sistema"
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        </button>

        {openMenu === 'info' && (
          <div className="app-shell__dropdown" role="dialog" aria-label="Informações do SERLabs">
            <h3 className="app-shell__dropdown-title">Sobre os Agendamentos</h3>
            <p className="app-shell__dropdown-text">
              Antecedência mínima de <strong>72 horas</strong>. Na <strong>Saúde</strong>, máxima de{' '}
              <strong>15 dias</strong>; em <strong>Tecnologia</strong> não há limite máximo.
            </p>
          </div>
        )}
      </div>

      {/* Ícone de Mensagens Internas */}
      {canVerMensagens && (
        <div className="app-shell__action-wrapper">
          <button
            type="button"
            className="app-shell__icon-btn"
            aria-label="Mensagens"
            aria-expanded={openMenu === 'mensagens'}
            aria-haspopup="dialog"
            onClick={() => toggleMenu('mensagens')}
            title="Mensagens internas"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </button>

          {openMenu === 'mensagens' && (
            <div className="app-shell__dropdown" role="dialog" aria-label="Mensagens internas">
              <h3 className="app-shell__dropdown-title">Mensagens internas</h3>
              <p className="app-shell__dropdown-text">
                Nenhuma mensagem no momento. Em breve você poderá conversar diretamente com a equipe
                técnica por aqui.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Ícone de Notificações */}
      {canVerNotificacoes && (
        <div className="app-shell__action-wrapper">
          <button
            type="button"
            data-tour="notificacoes-sino"
            className="app-shell__icon-btn"
            aria-label={bellAriaLabel}
            aria-expanded={openMenu === 'notificacoes'}
            aria-haspopup="dialog"
            onClick={() => toggleMenu('notificacoes')}
            title="Notificações"
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {totalNotificacoesBadge > 0 && (
              <span className="app-shell__badge" aria-hidden="true">
                {totalNotificacoesBadge > 9 ? '9+' : totalNotificacoesBadge}
              </span>
            )}
          </button>

          {openMenu === 'notificacoes' && (
            <div
              className={`app-shell__dropdown${ehDocente ? ' app-shell__dropdown--trocas' : ''}`}
              role="dialog"
              aria-label="Notificações"
            >
              <h3 className="app-shell__dropdown-title">Notificações</h3>
              {ehDocente && <TrocasNotificacoes trocas={trocas} />}
              <NotificacoesLista
                notificacoes={notificacoes.notificacoes}
                carregando={notificacoes.carregando}
                erro={notificacoes.erro}
                naoLidas={notificacoes.naoLidas}
                onRecarregar={notificacoes.recarregar}
                onSelecionar={handleSelecionarNotificacao}
                onMarcarTodas={notificacoes.marcarTodasComoLidas}
              />
            </div>
          )}
        </div>
      )}

      {/* Menu do Perfil */}
      <div className="app-shell__action-wrapper">
        <button
          type="button"
          className="app-shell__profile-btn"
          aria-label="Menu do perfil"
          aria-expanded={openMenu === 'perfil'}
          aria-haspopup="menu"
          onClick={() => toggleMenu('perfil')}
        >
          <span className="app-shell__avatar" aria-hidden="true">
            {getInitials(user.nome)}
          </span>
          <span className="app-shell__profile-info">
            <span className="app-shell__profile-name">{user.nome}</span>
            <span className="app-shell__profile-role">{perfilLabel}</span>
          </span>
        </button>

        {openMenu === 'perfil' && (
          <div
            className="app-shell__dropdown app-shell__dropdown--profile"
            role="menu"
            aria-label="Opções do perfil"
          >
            <div className="app-shell__dropdown-header">
              <strong>{user.nome}</strong>
              <span>{perfilLabel}</span>
            </div>

            {canVerConfiguracoes && (
              <button
                type="button"
                role="menuitem"
                className="app-shell__menu-item"
                onClick={abrirMinhaConta}
              >
                Configurações
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              className="app-shell__menu-item app-shell__menu-item--danger"
              onClick={signOut}
            >
              Sair da conta
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
