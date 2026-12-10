import { useEffect } from 'react';
import {
  cabecalhoOficialEscondido,
  cancelarFocoPendente,
  fecharVLibras,
  sincronizarBotaoFechar,
  VLIBRAS_CLOSE_BUTTON_ID,
  VLIBRAS_CLOSE_STYLE_ID,
  VLIBRAS_ROOT_ID,
} from './vlibras.js';

/**
 * Botão de fechar para o painel do VLibras enquanto o player não carrega.
 *
 * Sem o player (sem internet, rede que bloqueia o servidor do governo ou o localhost), o
 * painel fica só com a tela de carregamento e o widget não mostra como fechar. Este
 * componente não desenha nada na página: põe um X discreto no canto do painel e some assim
 * que o cabeçalho oficial do VLibras, com o X dele, aparece. Nesse mesmo estado, Esc com o
 * foco dentro do painel também fecha.
 */
export function VLibrasCloseButton() {
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined;

    let shadowObserver = null;
    let observedRoot = null;

    // O listener fica no shadow root, então só recebe o Esc com o foco dentro do painel e
    // não briga com outros diálogos da página.
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || !observedRoot?.shadowRoot) return;
      if (!cabecalhoOficialEscondido(observedRoot.shadowRoot)) return;
      event.preventDefault();
      fecharVLibras(observedRoot);
    };

    const conectar = () => {
      const root = document.getElementById(VLIBRAS_ROOT_ID);
      if (!root?.shadowRoot || root === observedRoot) return;

      shadowObserver?.disconnect();
      observedRoot?.shadowRoot?.removeEventListener('keydown', onKeyDown);
      observedRoot = root;
      shadowObserver = new MutationObserver(() => sincronizarBotaoFechar(root));
      shadowObserver.observe(root.shadowRoot, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'inert'],
      });
      root.shadowRoot.addEventListener('keydown', onKeyDown);
      sincronizarBotaoFechar(root);
    };

    // O VLibras só cria o elemento quando a pessoa abre o painel pela primeira vez.
    const bodyObserver = new MutationObserver(conectar);
    bodyObserver.observe(document.body, { childList: true });
    conectar();

    return () => {
      bodyObserver.disconnect();
      shadowObserver?.disconnect();
      cancelarFocoPendente();
      const shadow = observedRoot?.shadowRoot;
      shadow?.removeEventListener('keydown', onKeyDown);
      shadow?.getElementById(VLIBRAS_CLOSE_BUTTON_ID)?.remove();
      shadow?.getElementById(VLIBRAS_CLOSE_STYLE_ID)?.remove();
    };
  }, []);

  return null;
}
