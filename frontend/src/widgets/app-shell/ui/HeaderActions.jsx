import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERFIL_LABEL, PERMISSOES, hasPermission, useSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes.js';
import { IconButton } from '@/shared/ui/IconButton';
import { Menu, Popover } from '@/shared/ui/Menu';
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

  const handleMenuChange = (menuName, nextOpen) => {
    if (menuName === 'notificacoes' && nextOpen) {
      if (ehDocente) trocas.recarregar();
      notificacoes.recarregar();
    }
    setOpenMenu(nextOpen ? menuName : null);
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

  const profileMenuItems = [
    ...(canVerConfiguracoes
      ? [{ id: 'configuracoes', label: 'Configurações', onSelect: abrirMinhaConta }]
      : []),
    { id: 'sair', label: 'Sair da conta', danger: true, onSelect: signOut },
  ];

  return (
    <div className="app-shell__actions">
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
      <Popover
        className="app-shell__action-wrapper"
        panelClassName="app-shell__dropdown"
        open={openMenu === 'info'}
        onOpenChange={(nextOpen) => handleMenuChange('info', nextOpen)}
        ariaLabel="Informações do SERLabs"
        trigger={({ triggerProps }) => (
          <IconButton
            {...triggerProps}
            icon="info"
            className="app-shell__icon-btn"
            aria-label="Informações"
            title="Informações do sistema"
          />
        )}
      >
        <h3 className="app-shell__dropdown-title">Sobre os Agendamentos</h3>
        <p className="app-shell__dropdown-text">
          Antecedência mínima de <strong>72 horas</strong>. Na <strong>Saúde</strong>, máxima de{' '}
          <strong>15 dias</strong>; em <strong>Tecnologia</strong> não há limite máximo.
        </p>
      </Popover>

      {/* Ícone de Mensagens Internas */}
      {canVerMensagens && (
        <Popover
          className="app-shell__action-wrapper"
          panelClassName="app-shell__dropdown"
          open={openMenu === 'mensagens'}
          onOpenChange={(nextOpen) => handleMenuChange('mensagens', nextOpen)}
          ariaLabel="Mensagens internas"
          trigger={({ triggerProps }) => (
            <IconButton
              {...triggerProps}
              icon="chat"
              className="app-shell__icon-btn"
              aria-label="Mensagens"
              title="Mensagens internas"
            />
          )}
        >
          <h3 className="app-shell__dropdown-title">Mensagens internas</h3>
          <p className="app-shell__dropdown-text">
            Nenhuma mensagem no momento. Em breve você poderá conversar diretamente com a equipe
            técnica por aqui.
          </p>
        </Popover>
      )}

      {/* Ícone de Notificações */}
      {canVerNotificacoes && (
        <Popover
          className="app-shell__action-wrapper"
          panelClassName={`app-shell__dropdown${ehDocente ? ' app-shell__dropdown--trocas' : ''}`}
          open={openMenu === 'notificacoes'}
          onOpenChange={(nextOpen) => handleMenuChange('notificacoes', nextOpen)}
          ariaLabel="Notificações"
          trigger={({ triggerProps }) => (
            <IconButton
              {...triggerProps}
              icon="bell"
              data-tour="notificacoes-sino"
              className="app-shell__icon-btn"
              aria-label={bellAriaLabel}
              title="Notificações"
              badge={
                totalNotificacoesBadge > 0
                  ? totalNotificacoesBadge > 9
                    ? '9+'
                    : totalNotificacoesBadge
                  : undefined
              }
            />
          )}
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
        </Popover>
      )}

      {/* Menu do Perfil */}
      <Menu
        className="app-shell__action-wrapper"
        panelClassName="app-shell__dropdown app-shell__dropdown--profile"
        open={openMenu === 'perfil'}
        onOpenChange={(nextOpen) => handleMenuChange('perfil', nextOpen)}
        ariaLabel="Opções do perfil"
        header={
          <>
            <strong>{user.nome}</strong>
            <span>{perfilLabel}</span>
          </>
        }
        items={profileMenuItems}
        trigger={({ triggerProps }) => (
          <button
            type="button"
            className="app-shell__profile-btn"
            aria-label="Menu do perfil"
            {...triggerProps}
          >
            <span className="app-shell__avatar" aria-hidden="true">
              {getInitials(user.nome)}
            </span>
            <span className="app-shell__profile-info">
              <span className="app-shell__profile-name">{user.nome}</span>
              <span className="app-shell__profile-role">{perfilLabel}</span>
            </span>
          </button>
        )}
      />
    </div>
  );
}
