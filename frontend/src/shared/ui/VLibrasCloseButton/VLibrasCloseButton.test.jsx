import { act, render } from '@testing-library/react';
import { VLibrasCloseButton } from './VLibrasCloseButton.jsx';
import { fecharVLibras, VLIBRAS_CLOSE_BUTTON_ID, VLIBRAS_ROOT_ID } from './vlibras.js';

// Reproduz a estrutura que o VLibras v7 cria: #vlibras-app-root com shadow DOM, o painel
// #vlibras-app e o conteúdo do player (#vlibras-app-content), transparente até carregar.
function montarVLibras({ carregado = false, inert = false } = {}) {
  const root = document.createElement('div');
  root.id = VLIBRAS_ROOT_ID;
  root.setAttribute('data-active', 'true');
  const shadow = root.attachShadow({ mode: 'open' });
  const panel = document.createElement('div');
  panel.id = 'vlibras-app';
  const content = document.createElement('div');
  content.id = 'vlibras-app-content';
  content.className = carregado ? 'flex flex-col' : 'flex flex-col opacity-0';
  if (inert) content.setAttribute('inert', '');
  panel.appendChild(content);
  shadow.appendChild(panel);
  document.body.appendChild(root);
  return { root, shadow, content };
}

// Os MutationObserver avisam numa microtask.
const flush = () => act(() => Promise.resolve());

// Botão de Libras falso. O jsdom não calcula layout, então a visibilidade é controlada à mão.
function montarBotaoLibras() {
  const libras = document.createElement('button');
  libras.id = 'teste-botao-libras';
  document.body.appendChild(libras);
  const estado = { visivel: false };
  libras.getClientRects = () => (estado.visivel ? [{}] : []);
  window.VLibrasWidget = { initBtn: libras };
  return { libras, estado };
}

const pressionarEsc = (alvo) =>
  act(() => {
    alvo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });

describe('VLibrasCloseButton', () => {
  // A limpeza fica aqui para não vazar para os outros testes se uma asserção falhar no meio.
  afterEach(() => {
    jest.useRealTimers();
    document.getElementById(VLIBRAS_ROOT_ID)?.remove();
    document.getElementById('teste-botao-libras')?.remove();
    delete window.VLibrasWidget;
  });

  it('não desenha nada na página', () => {
    const { container } = render(<VLibrasCloseButton />);
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra o X no painel enquanto o player não carrega', async () => {
    render(<VLibrasCloseButton />);
    const { shadow } = montarVLibras();
    await flush();

    const button = shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID);
    expect(button).not.toBeNull();
    expect(button).toHaveAttribute('aria-label', 'Fechar o VLibras');
    expect(button.hidden).toBe(false);
  });

  it('esconde o X quando o cabeçalho oficial aparece e mostra de novo se o player sumir', async () => {
    render(<VLibrasCloseButton />);
    const { shadow, content } = montarVLibras();
    await flush();
    const button = shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID);

    content.classList.remove('opacity-0');
    await flush();
    expect(button.hidden).toBe(true);

    content.classList.add('opacity-0');
    await flush();
    expect(button.hidden).toBe(false);
  });

  it('fica escondido nas outras telas do widget, que têm navegação própria', async () => {
    render(<VLibrasCloseButton />);
    const { shadow } = montarVLibras({ inert: true });
    await flush();
    expect(shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID).hidden).toBe(true);
  });

  it('funciona também quando o VLibras já estava aberto antes do app montar', async () => {
    const { shadow } = montarVLibras();
    render(<VLibrasCloseButton />);
    await flush();
    expect(shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID).hidden).toBe(false);
  });

  it('ao clicar, fecha o painel pelo data-active e devolve o foco ao botão de Libras quando ele reaparece', async () => {
    jest.useFakeTimers();
    // O botão de Libras começa escondido e "reaparece" depois de 100 ms.
    const { libras, estado } = montarBotaoLibras();

    render(<VLibrasCloseButton />);
    const { root, shadow } = montarVLibras();
    await flush();

    act(() => shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID).click());
    expect(root).toHaveAttribute('data-active', 'false');
    expect(libras).not.toHaveFocus();

    estado.visivel = true;
    act(() => jest.advanceTimersByTime(100));
    expect(libras).toHaveFocus();
  });

  it('Esc com o foco no painel fecha enquanto o player não carrega', async () => {
    render(<VLibrasCloseButton />);
    const { root, content } = montarVLibras();
    await flush();

    pressionarEsc(content);
    expect(root).toHaveAttribute('data-active', 'false');
  });

  it('Esc não faz nada quando o player carregou e vale o X oficial', async () => {
    render(<VLibrasCloseButton />);
    const { root, content } = montarVLibras({ carregado: true });
    await flush();

    pressionarEsc(content);
    expect(root).toHaveAttribute('data-active', 'true');
  });

  it('ao desmontar, cancela a espera para devolver o foco', async () => {
    jest.useFakeTimers();
    const { libras, estado } = montarBotaoLibras();
    const { unmount } = render(<VLibrasCloseButton />);
    const { shadow } = montarVLibras();
    await flush();

    act(() => shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID).click());
    unmount();
    estado.visivel = true;
    act(() => jest.advanceTimersByTime(1000));
    expect(libras).not.toHaveFocus();
  });

  it('remove o botão ao desmontar', async () => {
    const { unmount } = render(<VLibrasCloseButton />);
    const { shadow } = montarVLibras();
    await flush();

    unmount();
    expect(shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID)).toBeNull();
  });

  it('fecharVLibras não quebra quando o widget não carregou', () => {
    expect(fecharVLibras()).toBe(false);
  });
});
