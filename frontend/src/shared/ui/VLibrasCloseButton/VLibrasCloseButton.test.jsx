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

describe('VLibrasCloseButton', () => {
  afterEach(() => {
    document.getElementById(VLIBRAS_ROOT_ID)?.remove();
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
    const libras = document.createElement('button');
    document.body.appendChild(libras);
    // O jsdom não calcula layout: o botão começa escondido e "reaparece" depois de 100 ms.
    let visivel = false;
    libras.getClientRects = () => (visivel ? [{}] : []);
    window.VLibrasWidget = { initBtn: libras };

    render(<VLibrasCloseButton />);
    const { root, shadow } = montarVLibras();
    await flush();

    act(() => shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID).click());
    expect(root).toHaveAttribute('data-active', 'false');
    expect(libras).not.toHaveFocus();

    visivel = true;
    act(() => jest.advanceTimersByTime(100));
    expect(libras).toHaveFocus();

    libras.remove();
    jest.useRealTimers();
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
