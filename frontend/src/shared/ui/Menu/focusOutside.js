const TABBABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Leva o foco ao próximo elemento focável do documento que vem depois de `container`
 * (fora dele). Usado quando Tab sai de um menu ou popover não modal: o painel fecha e o
 * foco segue o fluxo normal da página. Retorna `false` se não houver próximo elemento.
 */
export function focusNextTabbableAfter(container) {
  if (!container) return false;
  const next = Array.from(document.querySelectorAll(TABBABLE_SELECTOR)).find(
    (element) =>
      !container.contains(element) &&
      container.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  if (!next) return false;
  next.focus();
  return true;
}
