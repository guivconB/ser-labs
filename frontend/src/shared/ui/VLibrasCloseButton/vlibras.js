// O VLibras (v7) desenha o painel dentro do shadow DOM deste elemento e abre ou fecha o
// painel conforme o atributo data-active dele. É o mesmo caminho que o botão de Libras usa.
export const VLIBRAS_ROOT_ID = 'vlibras-app-root';
export const VLIBRAS_CLOSE_BUTTON_ID = 'serlabs-vlibras-fechar';
export const VLIBRAS_CLOSE_STYLE_ID = 'serlabs-vlibras-fechar-estilo';

// O CSS da página não entra no shadow DOM, mas as variáveis do global.css entram (são
// herdadas), então o botão segue as cores do sistema, inclusive no alto contraste.
const CLOSE_BUTTON_CSS = `
.serlabs-vlibras-fechar {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2147483647;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--color-border, #d4dfe8);
  border-radius: var(--radius-pill, 999px);
  background: var(--color-surface, #ffffff);
  color: var(--color-text, #0b0b0b);
  cursor: pointer;
  transition:
    background-color var(--transition-fast, 180ms ease-in-out),
    border-color var(--transition-fast, 180ms ease-in-out);
}
.serlabs-vlibras-fechar:hover {
  background: var(--color-chip, #e6eff8);
  border-color: var(--color-primary, #7ab8ee);
}
.serlabs-vlibras-fechar:focus-visible {
  outline: 2px solid var(--color-focus, #2f7fc7);
  outline-offset: 2px;
}
.serlabs-vlibras-fechar[hidden] {
  display: none;
}
.serlabs-vlibras-fechar svg {
  width: 16px;
  height: 16px;
}
`;

const CLOSE_ICON_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" ' +
  'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>';

const FOCO_INTERVALO_MS = 50;
const FOCO_TENTATIVAS = 20;

// Só uma espera de foco por vez: um novo fechamento ou a desmontagem cancelam a anterior.
let focoTimer = null;

export function cancelarFocoPendente() {
  if (focoTimer !== null) {
    window.clearTimeout(focoTimer);
    focoTimer = null;
  }
}

// Com o painel aberto, o VLibras esconde o botão de Libras e só o mostra de novo depois de
// processar o fechamento. Espera o botão aparecer (até 1 s) para devolver o foco a ele.
function focarBotaoLibras(tentativa = 0) {
  focoTimer = null;
  const button = window.VLibrasWidget?.initBtn;
  if (!button?.focus) return;
  if (button.getClientRects().length > 0) {
    button.focus();
    return;
  }
  if (tentativa < FOCO_TENTATIVAS) {
    focoTimer = window.setTimeout(() => focarBotaoLibras(tentativa + 1), FOCO_INTERVALO_MS);
  }
}

/** Fecha o painel do VLibras e devolve o foco ao botão de Libras. */
export function fecharVLibras(root = document.getElementById(VLIBRAS_ROOT_ID)) {
  if (!root) return false;
  root.setAttribute('data-active', 'false');
  cancelarFocoPendente();
  focarBotaoLibras();
  return true;
}

// O X oficial fica no cabeçalho do player (#vlibras-app-content), que o widget deixa
// transparente enquanto o player carrega ou quando ele falha (o caso do localhost). Só
// nesse estado o nosso X aparece. Com `inert`, o widget está em outra tela dele (dicionário,
// ajustes), que tem navegação própria.
export function cabecalhoOficialEscondido(shadow) {
  const content = shadow.getElementById('vlibras-app-content');
  if (!content) return false;
  return content.classList.contains('opacity-0') && !content.hasAttribute('inert');
}

function criarBotao(root) {
  const button = document.createElement('button');
  button.type = 'button';
  button.id = VLIBRAS_CLOSE_BUTTON_ID;
  button.className = 'serlabs-vlibras-fechar';
  button.title = 'Fechar';
  button.setAttribute('aria-label', 'Fechar o VLibras');
  button.innerHTML = CLOSE_ICON_SVG;
  button.addEventListener('click', () => fecharVLibras(root));
  return button;
}

export function sincronizarBotaoFechar(root) {
  const shadow = root.shadowRoot;
  const panel = shadow?.getElementById('vlibras-app');
  if (!panel) return;

  if (!shadow.getElementById(VLIBRAS_CLOSE_STYLE_ID)) {
    const style = document.createElement('style');
    style.id = VLIBRAS_CLOSE_STYLE_ID;
    style.textContent = CLOSE_BUTTON_CSS;
    shadow.appendChild(style);
  }

  let button = shadow.getElementById(VLIBRAS_CLOSE_BUTTON_ID);
  if (!button || button.parentNode !== panel) {
    button?.remove();
    button = criarBotao(root);
    panel.appendChild(button);
  }

  const hidden = !cabecalhoOficialEscondido(shadow);
  if (button.hidden !== hidden) button.hidden = hidden;
}
