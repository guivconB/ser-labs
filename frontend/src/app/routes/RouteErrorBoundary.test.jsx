import { Suspense, lazy } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { RouteErrorBoundary } from './RouteErrorBoundary.jsx';
import { isChunkLoadError } from './isChunkLoadError.js';

function Quebra() {
  throw new Error('falha qualquer');
}

function renderComRotas(rotas, { onReload = jest.fn(), path = '/' } = {}) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/ok">ir para ok</Link>
      <RouteErrorBoundary onReload={onReload}>
        <Suspense fallback={<p>carregando</p>}>
          <Routes>{rotas}</Routes>
        </Suspense>
      </RouteErrorBoundary>
    </MemoryRouter>,
  );
  return { onReload };
}

describe('RouteErrorBoundary', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    // O React registra no console os erros capturados pelo boundary
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('reconhece erros de carregamento de chunk', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /a.js')),
    ).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(Object.assign(new Error('x'), { name: 'ChunkLoadError' }))).toBe(true);
    expect(isChunkLoadError(new Error('outra coisa'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('mostra o aviso de nova versão e recarrega quando a página lazy não carrega', async () => {
    const PaginaQueFalha = lazy(() =>
      Promise.reject(new TypeError('Failed to fetch dynamically imported module: /pagina.js')),
    );
    const { onReload } = renderComRotas(<Route path="/" element={<PaginaQueFalha />} />);

    const titulo = await screen.findByRole('heading', { name: 'O SERLabs foi atualizado' });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(titulo).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Recarregar página' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('mostra mensagem genérica para outros erros e volta a renderizar ao trocar de rota', async () => {
    renderComRotas(
      <>
        <Route path="/" element={<Quebra />} />
        <Route path="/ok" element={<p>página ok</p>} />
      </>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Não foi possível abrir esta página' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'ir para ok' }));
    expect(await screen.findByText('página ok')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
