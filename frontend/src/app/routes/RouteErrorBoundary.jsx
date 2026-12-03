import { Component, createRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '@/shared/ui/Button';
import '@/shared/ui/State/State.css';
import { isChunkLoadError } from './isChunkLoadError.js';

function recarregarPagina() {
  window.location.reload();
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
    this.titleRef = createRef();
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps, prevState) {
    // Ao navegar para outra rota, tenta renderizar de novo
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
      return;
    }
    // Leva o foco para o título do erro, para o leitor de tela anunciar o que aconteceu
    if (this.state.error && !prevState.error) {
      this.titleRef.current?.focus();
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunk = isChunkLoadError(error);
    const { onReload = recarregarPagina } = this.props;

    return (
      <main className="ui-state ui-state--error" role="alert">
        <div>
          <h1 ref={this.titleRef} tabIndex={-1} className="ui-state__title ui-state__title--error">
            {chunk ? 'O SERLabs foi atualizado' : 'Não foi possível abrir esta página'}
          </h1>
          <p className="ui-state__text">
            {chunk
              ? 'Uma nova versão do sistema foi publicada. Recarregue a página para continuar.'
              : 'Algo deu errado ao carregar a tela. Recarregue a página; se o problema continuar, avise o suporte.'}
          </p>
        </div>
        <Button onClick={onReload}>Recarregar página</Button>
      </main>
    );
  }
}

export function RouteErrorBoundary({ children, onReload }) {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname} onReload={onReload}>
      {children}
    </ErrorBoundary>
  );
}
