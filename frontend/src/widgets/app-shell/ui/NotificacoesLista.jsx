export function NotificacoesLista({
  notificacoes,
  carregando,
  erro,
  onRecarregar,
  onSelecionar,
  onMarcarTodas,
  naoLidas,
}) {
  if (erro && notificacoes.length === 0) {
    return (
      <div className="notificacoes-sino__erro" role="alert">
        <p>{erro}</p>
        <button type="button" className="notificacoes-sino__link-btn" onClick={onRecarregar}>
          Tentar novamente
        </button>
      </div>
    );
  }

  if (carregando && notificacoes.length === 0) {
    return <p className="app-shell__dropdown-text">Carregando notificações...</p>;
  }

  if (notificacoes.length === 0) {
    return (
      <p className="app-shell__dropdown-text">
        Você está em dia! Avisos sobre reservas, aprovações e trocas aparecerão aqui.
      </p>
    );
  }

  return (
    <div className="notificacoes-sino">
      {naoLidas > 0 && (
        <div className="notificacoes-sino__barra">
          <button type="button" className="notificacoes-sino__link-btn" onClick={onMarcarTodas}>
            Marcar todas como lidas
          </button>
        </div>
      )}
      <ul className="notificacoes-sino__lista" aria-label="Lista de notificações">
        {notificacoes.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={`notificacoes-sino__item${
                item.lida ? '' : ' notificacoes-sino__item--nao-lida'
              }`}
              onClick={() => onSelecionar(item)}
            >
              <div className="notificacoes-sino__topo">
                <span className="notificacoes-sino__titulo">{item.titulo}</span>
                {!item.lida && <span className="notificacoes-sino__ponto" aria-label="Não lida" />}
              </div>
              <p className="notificacoes-sino__mensagem">{item.mensagem}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
