# ♿ Acessibilidade no SERLabs

O que o front oferece para quem usa teclado, leitor de tela, alto contraste ou Libras, e como manter isso ao criar telas novas.

---

## 1. Menu de acessibilidade

O componente `AccessibilityWidget` (`frontend/src/shared/ui/AccessibilityWidget`) fica fixo em todas as telas, montado no `App.jsx`.

| Recurso               | Como funciona                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Alto contraste**    | Liga `data-high-contrast="true"` e a classe `high-contrast` na tag `<html>`. As cores mudam pelas variáveis CSS definidas no `global.css`. |
| **Tamanho da fonte**  | Botões `A-` e `A+` mudam a escala de **80% a 140%**, em passos de 10%, pela variável `--a11y-font-scale`.                                  |
| **Restaurar padrão**  | Volta o contraste e a fonte ao normal.                                                                                                     |
| **Lembrar a escolha** | As preferências ficam no navegador (`localStorage`), na chave `serlabs:a11y`.                                                              |

---

## 2. VLibras (tradução para Libras)

O widget oficial do governo está no `frontend/index.html`: os elementos `vw`, `vw-access-button` e `vw-plugin-wrapper` e o script `https://vlibras.gov.br/app/vlibras-plugin.js`.

- Ele **carrega de um servidor externo**, então precisa de internet. Sem ela, o resto do sistema funciona normalmente e só o botão de Libras não aparece.
- O mesmo arquivo declara o idioma da página: `<html lang="pt-BR">`, para o leitor de tela usar a pronúncia certa.
- **Player que não carrega:** o botão de fechar oficial do VLibras fica no cabeçalho do player, que o widget esconde enquanto o player carrega ou quando ele falha (rede que bloqueia o servidor do governo, por exemplo). Para o painel não ficar preso na tela, o `VLibrasCloseButton` (`frontend/src/shared/ui/VLibrasCloseButton`) põe um X no canto do painel só nesse estado, com as cores do `global.css`. Ele fecha pelo mesmo caminho do widget (atributo `data-active` do `#vlibras-app-root`), o VLibras guarda que o painel está fechado e o foco volta para o botão de Libras. Nesse mesmo estado, Esc com o foco dentro do painel também fecha. Quando o player carrega, o X some e vale o do próprio VLibras.
- O VLibras desenha tudo num shadow DOM e muda a estrutura entre versões. Ao atualizar o widget, abra o painel no navegador com o player bloqueado (DevTools → Network → bloquear `*app/unity/*`) e confira se o X ainda aparece.

---

## 3. Teclado e leitor de tela

- **Pular para o conteúdo:** nas telas com cabeçalho (`AppShell`), o primeiro item ao apertar `Tab` é o link "pular para o conteúdo" (`.skip-link`), que leva ao `<main id="main-content">`.
- **Abas do painel** (`role="tablist"`): `←` e `→` trocam de aba, e `Home` e `End` vão para a primeira e a última.
- **Menus e diálogos do cabeçalho** (`shared/ui/Menu` e `Popover`) têm `aria-haspopup`, `aria-expanded`, navegação por setas (`↑`, `↓`, `Home`, `End`), fechamento com `Esc` e retorno de foco ao gatilho; como são não modais, o foco não fica preso: `Tab` no fim do painel fecha e segue para o próximo elemento da página, e `Shift+Tab` volta ao gatilho (o `Popover` aceita `trapFocus` se algum caso precisar prender o foco); os cabeçalhos das tabelas (`shared/ui/DataTable`) usam `scope="col"` e `aria-sort`.
- **Botões apenas de ícone** (`shared/ui/IconButton`) exigem `aria-label` (com aviso em desenvolvimento quando omitido); campos de busca (`shared/ui/SearchField`) mantêm `<label>` vinculado e suportam `Esc` para limpar/fechar sem perder foco.
- **Tela de carregamento** (`shared/ui/LoadingScreen`) expõe `role="status"` e `aria-live="polite"`, e em `prefers-reduced-motion` desativa as animações das esferas e mantém o texto `"Carregando…"` visível.
- **Foco visível:** os campos de busca das páginas de gestão mostram o contorno de foco do teclado (`:focus-visible`).

---

## 4. Ao criar uma tela ou componente novo

- **Cores só por variáveis** (`var(--...)` do `global.css`), nunca um valor fixo, senão o alto contraste não alcança.
- Se um componente precisar de ajuste no alto contraste, use o seletor `html[data-high-contrast='true'] .seu-componente`, como o `.skip-link` já faz.
- **Tamanhos que acompanham a escala de fonte:** use `rem`/`em`, ou multiplique o valor fixo pela variável, como o `global.css` e o `LaboratorioCard.css` fazem: `calc(14px * var(--a11y-font-scale, 1))`.
- Todo botão que só tem ícone precisa de `aria-label`. Busque elementos nos testes por papel (`getByRole`), como diz o [`TESTES.md`](./TESTES.md).
- O foco de teclado não pode sumir quando algo é desativado ou fechado (veja as armadilhas no `TESTES.md`).

---

## 5. Testes

- `AccessibilityWidget.test.jsx` cobre o menu.
- `AppShell.test.jsx` e `tabsConfig.test.js` cobrem o link de pular, as abas e a navegação por teclado.
- `LoadingScreen.test.jsx`, `IconButton.test.jsx`, `SearchField.test.jsx`, `DataTable.test.jsx` e `Menu.test.jsx` cobrem `role="status"`, `prefers-reduced-motion`, `aria-label`, navegação por setas, foco preso e retorno do foco.
- O jsdom não reproduz perda de foco nem o VLibras: confira os dois **no navegador**.
