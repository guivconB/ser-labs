# 🧭 Tarefa: Tela de Introdução (Intro) do SERLabs

Guia completo, passo a passo, para construir a **primeira tela do sistema**. Ela é simples de propósito: serve para você praticar React, CSS, rotas e testes dentro da arquitetura do projeto.

> **Como usar este guia:** leia um passo, tente fazer sozinho e só depois abra o bloco **"Ver solução"**. Copiar sem entender não ajuda: o objetivo é aprender. Se travar por mais de 30 minutos num passo, abra a solução e depois explique para você mesmo por que ela funciona.

---

## 0. Resumo da tarefa

| Item | Valor |
|------|-------|
| Tela | Intro com os botões **Entrar** e **Técnico** |
| Rota | `/` (a página inicial do site) |
| Figma | Arquivo **SERLabs**, página **Prototype**, frame **`Pag_Intro Button`**: [abrir no Figma](https://www.figma.com/design/hkyr3BQVO4FBNuNOPr52YV/SERLabs?node-id=92-273) |
| Dificuldade | Baixa |
| Tempo estimado | Meio dia a 1 dia |
| Branch | `feat/T<número do card>-tela-intro` (ex.: `feat/T30-tela-intro`) |
| Depende de | PR da branch `feat/dashboard-base` **já mergeado na `develop`** (é nele que estão as imagens do logo e a `PublicOnlyRoute`) |
| Você vai praticar | JSX, CSS (flexbox, `position: absolute`, `transform`), variáveis CSS, React Router (`<Link>`), props de componente, import de imagens no Vite, testes com Jest + Testing Library e fluxo de Git/PR |

### O que a tela faz
1. Mostra o **símbolo do SERLabs** (as esferas), o título **SERLABS** e o subtítulo **"Sistema de Agendamento de Laboratórios"**.
2. Tem dois botões, **Entrar** e **Técnico**. **Os dois levam para `/login`**: o login é um só para todo mundo, e o sistema descobre o perfil (Docente, Técnico ou Coordenação) depois que a pessoa entra.
3. Tem um fundo em degradê azul → amarelo e duas "nuvens" de bolhas decorativas, no canto superior esquerdo e no canto inferior direito.
4. Quem **já está logado** e abre `/` vai direto para o painel (`/painel`).

### O que a tela NÃO faz (fora do escopo)
- ❌ Animação do logo. Isso é a tela de **Loading**, outra tarefa do backlog.
- ❌ Chamar API ou backend. Esta tela não tem dados.
- ❌ Mexer no login, no cadastro, no `AuthLayout` ou no dashboard.
- ❌ Instalar biblioteca nova (Tailwind, styled-components, framer-motion etc.).

---

## 1. Antes de começar

### 1.1 Leia (uns 15 minutos)
- [`ONBOARDING.md`](./ONBOARDING.md): regras do time.
- [`COMO_RODAR.md`](./COMO_RODAR.md): como subir o frontend.
- [`PLANO_IMPLEMENTACAO_FRONTEND.md`](./PLANO_IMPLEMENTACAO_FRONTEND.md), seções 0 e 6: decisões de produto e backlog.

### 1.2 Entenda a arquitetura FSD em 1 minuto
O frontend é dividido em **camadas**. Uma camada só pode importar das camadas **abaixo** dela:

```
app       → configuração global: rotas, providers, CSS global
pages     → telas inteiras             ← a sua tela fica aqui
widgets   → blocos grandes reutilizáveis
features  → ações do usuário (login, cadastro)
entities  → dados do domínio (usuário, reserva, laboratório)
shared    → peças genéricas: botões, imagens, utilitários   ← o Button fica aqui
```

Na prática, nesta tarefa:
- `pages/intro` pode importar de `shared` ✅
- `shared/ui/Button` **não** pode importar de `pages` ❌
- Importe sempre pelo `index.js` da pasta (ex.: `@/shared/ui/Button`), nunca de um arquivo de dentro de outra pasta.
- O `@/` é um atalho para `frontend/src/` (configurado no `vite.config.js` e no Jest).

### 1.3 Prepare o ambiente
Crie a branch a partir da `develop` atualizada:

```bash
git checkout develop
```

```bash
git pull
```

```bash
git checkout -b feat/T30-tela-intro
```

Troque `T30` pelo número do card no Trello. Depois instale as dependências (só precisa na primeira vez ou quando o `package.json` mudar) e suba o frontend:

```bash
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173/`. Hoje aparece uma página provisória com o texto **"SERLabs - Frontend"**. É ela que você vai substituir.

### 1.4 Confira se as imagens já estão no repositório
Elas já foram baixadas do Figma (os links do Figma expiram em 7 dias, então **não use links do Figma no código**):

```
frontend/src/shared/assets/brand/
├── logo-simbolo.svg      # as 7 esferas do logo (cor #1E1E1E)
├── bolhas-esquerda.svg   # bolhas do canto superior esquerdo
└── bolhas-direita.svg    # bolhas do canto inferior direito
```

**Não edite esses arquivos.** Se algum não existir, avise o líder do front antes de continuar.

---

## 2. Especificação visual (tirada do Figma)

> O frame do Figma tem **1920 × 1080 px**. As medidas abaixo são nesse tamanho.

### 2.1 ⚠️ O que IGNORAR no Figma
- **As duas faixas cinza** (`#515151`, 103 px de altura) no topo e no rodapé do frame (`Rectangle 26` e `Rectangle 27`). Elas são só a "moldura" da apresentação do protótipo, **não fazem parte da tela**. O degradê ocupa a tela inteira.
- **A camada `image 1`**: está com opacidade 0 (invisível).
- **O código que o Figma gera** (Dev Mode): ele usa `position: absolute` em tudo e Tailwind. Não copie. Use os valores, mas monte o layout com **flexbox**, como neste guia.

### 2.2 Fundo
| Propriedade | Valor |
|-------------|-------|
| Tipo | Degradê linear, ângulo **65.5°** |
| Cor inicial (0%) | `#8DC6F4` (azul) |
| Cor final (100%) | `#F1F9B3` (amarelo) |
| Ocupa | A tela inteira (`min-height: 100vh`) |

### 2.3 Bolhas decorativas
São duas imagens SVG grandes, giradas e meio "cortadas" pela borda da tela. Elas **não recebem clique** e **não são lidas por leitores de tela** (são decorativas).

| Bolha | Arquivo | Tamanho | Centro da imagem | Rotação |
|-------|---------|---------|------------------|---------|
| Esquerda (canto superior esquerdo) | `bolhas-esquerda.svg` | 759 × 793 px | `left: 34px`, `top: 170px` | `60.66deg` |
| Direita (canto inferior direito) | `bolhas-direita.svg` | 744 × 774 px | `left: calc(100% + 44px)`, `top: calc(100% - 197px)` | `-116.36deg` |

O truque para posicionar pelo **centro** é `transform: translate(-50%, -50%) rotate(...)`. A opacidade (bem clarinha) já está dentro do SVG; não adicione `opacity` no CSS.

### 2.4 Conteúdo central (de cima para baixo)

| # | Elemento | Especificação |
|---|----------|---------------|
| 1 | **Símbolo do logo** | `logo-simbolo.svg` em **224 × 233 px**, girado **-36.95°**, dentro de uma caixa de **319 × 321 px** (o espaço que ele ocupa girado). Essa caixa "sobra" embaixo, então ela tem `margin-bottom: -58px` para o título ficar na posição do Figma |
| 2 | **Título "SERLABS"** | Inter **Medium (500)**, **96 px**, espaçamento entre letras **10%** (`letter-spacing: 0.1em`), cor `#1E1E1E`, `line-height: normal`. É o `<h1>` da página |
| 3 | **Subtítulo** | "Sistema de Agendamento de Laboratórios": Inter **Regular (400)**, **32 px**, cor `#000000`, **13 px** abaixo do título |
| 4 | **Botão Entrar** | **32 px** abaixo do subtítulo. Ver 2.5 |
| 5 | **Botão Técnico** | **13 px** abaixo do Entrar. Ver 2.5 |

O conjunto fica **centralizado na horizontal** e **um pouco acima do centro** na vertical. Para isso, use `padding-bottom: 98px` no contêiner. Com esse valor, em 1920 × 1080 o título começa em `y = 482px` e o botão Entrar em `y = 682px`, exatamente como no Figma.

### 2.5 Botões
Os dois botões têm **194 × 50 px**, cantos arredondados de **20 px**, texto Inter **Semi Bold (600)** **17 px**, centralizado.

| Botão | Fundo | Borda | Texto | Destino |
|-------|-------|-------|-------|---------|
| **Entrar** | `#FFFFFF` | nenhuma | `#000000` | `/login` |
| **Técnico** | transparente | `1.5px solid #3361B0` | `#3361B0` | `/login` |

**Hover** (mouse em cima): no Figma o botão cresce de 194 × 50 para 208 × 60. Faça com `transform: scale(1.07)` e uma transição de `150ms`. Quem tem a opção de "reduzir movimento" ligada no sistema não deve ver a animação (`prefers-reduced-motion`).

**Foco pelo teclado:** já existe um contorno global (`:focus-visible` no `global.css`). Não remova o `outline`.

> 💡 Por que **link** e não **botão**? Os dois só levam para outra página. Em HTML, o que leva para outra página é um **link** (`<a>`, ou `<Link>` do React Router). Ele funciona com Ctrl+clique, botão do meio do mouse e leitor de tela. A *aparência* é de botão, mas o *elemento* é um link.

### 2.6 Celular (telas até 720 px de largura)
O Figma só tem a versão desktop. No celular:
- Título: **48 px**. Subtítulo: **18 px**.
- Símbolo: imagem com **140 × 146 px**, caixa de **200 × 201 px**, `margin-bottom: -36px`.
- Bolhas: **400 px** de largura (altura automática). Isso evita que elas cubram o texto.
- Nada pode passar da largura da tela (sem rolagem horizontal).

---

## 3. Passo a passo

### Passo 1: Ensinar o Jest a lidar com imagens
**Por quê:** quando um componente faz `import simbolo from '...svg'`, o **Vite** entende e devolve o endereço da imagem. O **Jest** (que roda os testes) não entende e quebra com `SyntaxError`. Vamos mandar o Jest trocar qualquer imagem por um texto qualquer, como já é feito com os arquivos `.css` (veja `frontend/styleMock.cjs`).

1. Crie `frontend/fileMock.cjs`.
2. No `frontend/package.json`, dentro de `"jest"` → `"moduleNameMapper"`, adicione uma linha para `svg`, `png`, `jpg` e `webp` **antes** da linha `"^@/(.*)$"` (a ordem importa: o Jest usa a primeira regra que combinar).

<details>
<summary>Ver solução</summary>

`frontend/fileMock.cjs`:
```js
// Usado apenas pelo Jest: imagens importadas nos componentes viram um texto fixo.
module.exports = 'test-file-stub';
```

`frontend/package.json` (trecho):
```json
"moduleNameMapper": {
  "\\.css$": "<rootDir>/styleMock.cjs",
  "\\.(svg|png|jpe?g|webp)$": "<rootDir>/fileMock.cjs",
  "^@/shared/config/env(\\.js)?$": "<rootDir>/src/shared/config/env.jest.js",
  "^@/(.*)$": "<rootDir>/src/$1"
},
```
</details>

---

### Passo 2: Adicionar as cores da Intro como variáveis CSS
**Por quê:** o projeto não usa cor "solta" no meio do CSS. Todas as cores ficam em variáveis no `frontend/src/app/styles/global.css`, dentro de `:root`. Se a cor mudar um dia, muda num lugar só.

Adicione 4 variáveis no `:root`, **sem apagar as que já existem**:

| Variável | Valor | Uso |
|----------|-------|-----|
| `--color-brand-gradient-from` | `#8dc6f4` | início do degradê |
| `--color-brand-gradient-to` | `#f1f9b3` | fim do degradê |
| `--color-text-strong` | `#1e1e1e` | título SERLABS |
| `--color-brand-blue` | `#3361b0` | botão Técnico |

<details>
<summary>Ver solução</summary>

No final do bloco `:root` de `frontend/src/app/styles/global.css`:
```css
  --color-brand-gradient-from: #8dc6f4;
  --color-brand-gradient-to: #f1f9b3;
  --color-text-strong: #1e1e1e;
  --color-brand-blue: #3361b0;
```
</details>

---

### Passo 3: Dar "variantes" e suporte a link ao `Button`
**Por quê:** o `Button` de `frontend/src/shared/ui/Button/` só tem um visual (fundo azul, texto branco), usado no login e no cadastro. A Intro precisa de mais dois visuais, e os botões dela são **links**. Em vez de criar outro componente, vamos **ensinar o `Button` existente** a:
- receber `variant`: `'primary'` (padrão, o atual), `'light'` (branco) ou `'outline'` (só a borda);
- receber `to`: se vier, ele renderiza um `<Link>` do React Router em vez de `<button>`.

**Regra de ouro:** quem já usa `<Button>` sem essas props (login, cadastro, Sair do painel) **tem que continuar igualzinho**. Por isso `variant` começa como `'primary'` e o CSS atual de `.ui-button` não muda.

O que fazer:
1. Em `Button.jsx`, receba `variant = 'primary'` e `to`. Monte a lista de classes `ui-button`, `ui-button--<variant>` e a `className` recebida. Se tiver `to`, devolva `<Link to={to} className={...}>`; se não, o `<button>` de sempre.
2. Em `Button.css`:
   - em `.ui-button`, adicione `text-decoration: none` (links vêm sublinhados) e inclua `transform` na `transition`;
   - crie `.ui-button--light` e `.ui-button--outline` com as cores do item 2.5, `border-radius: 20px` e o hover com `scale(1.07)`;
   - dentro do `@media (prefers-reduced-motion: reduce)` que já existe, desligue o `transform` do hover.
3. Crie `Button.test.jsx` com 3 testes: sem `to` vira `<button>`; com `to` vira link com o `href` certo; a classe da variante é aplicada.

<details>
<summary>Ver solução: Button.jsx</summary>

```jsx
import { Link } from 'react-router-dom';
import './Button.css';

// variant: 'primary' (padrão) | 'light' | 'outline'
// to: se informado, o botão vira um link do React Router (use para navegação)
export function Button({
  children,
  type = 'button',
  variant = 'primary',
  to,
  className,
  ...props
}) {
  const classes = ['ui-button', `ui-button--${variant}`, className].filter(Boolean).join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
```
</details>

<details>
<summary>Ver solução: Button.css (só as partes que mudam)</summary>

Dentro de `.ui-button`, troque a linha da `transition` e adicione `text-decoration`:
```css
  text-decoration: none;
  transition:
    background-color 150ms ease,
    transform 150ms ease;
```

Depois do bloco `.ui-button:disabled { ... }`, adicione:
```css
/* Variantes usadas na Intro (Figma: Pag_Intro Button) */
.ui-button--light,
.ui-button--outline {
  border-radius: 20px;
}

.ui-button--light {
  background: var(--color-surface);
  color: #000;
}

.ui-button--outline {
  border: 1.5px solid var(--color-brand-blue);
  background: transparent;
  color: var(--color-brand-blue);
}

/* No Figma o botão cresce no hover (194×50 → 208×60) */
.ui-button--light:hover:not(:disabled),
.ui-button--outline:hover:not(:disabled) {
  transform: scale(1.07);
}

.ui-button--light:hover:not(:disabled) {
  background: var(--color-surface);
}

.ui-button--outline:hover:not(:disabled) {
  background: transparent;
}
```

E no `@media (prefers-reduced-motion: reduce)` que já existe no fim do arquivo, deixe assim:
```css
@media (prefers-reduced-motion: reduce) {
  .ui-button {
    transition: none;
  }

  .ui-button:hover:not(:disabled) {
    transform: none;
  }
}
```

> Por que repetir `background` no hover das variantes? A regra `.ui-button:hover:not(:disabled)` (que já existe) pinta o fundo de azul no hover. Sem sobrescrever, o botão branco ficaria azul ao passar o mouse.
</details>

<details>
<summary>Ver solução: Button.test.jsx</summary>

`frontend/src/shared/ui/Button/Button.test.jsx`:
```jsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Button } from './Button.jsx';

describe('Button', () => {
  it('sem "to", é um botão comum com a variante padrão', () => {
    render(<Button>Salvar</Button>);
    const botao = screen.getByRole('button', { name: 'Salvar' });
    expect(botao).toHaveAttribute('type', 'button');
    expect(botao).toHaveClass('ui-button', 'ui-button--primary');
  });

  it('com "to", vira um link para a rota', () => {
    render(
      <MemoryRouter>
        <Button to="/login">Entrar</Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
  });

  it('aplica a classe da variante', () => {
    render(
      <MemoryRouter>
        <Button to="/login" variant="outline">
          Técnico
        </Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Técnico' })).toHaveClass('ui-button--outline');
  });
});
```
</details>

✅ **Confira:** `npm test` passando e as telas de login (`/login`) e cadastro (`/registrar`) **com a mesma cara de antes**.

---

### Passo 4: Criar a página `IntroPage`
Crie a pasta `frontend/src/pages/intro/` com 3 arquivos:

```
frontend/src/pages/intro/
├── index.js          # "porta de entrada" da pasta: só reexporta a página
├── IntroPage.jsx     # o componente
└── IntroPage.css     # o estilo
```

**Estrutura do JSX** (de fora para dentro):
```
<main class="intro">                       ← fundo em degradê, tela inteira
  <img class="intro__bolhas ...esquerda">  ← decorativa (alt="")
  <img class="intro__bolhas ...direita">   ← decorativa (alt="")
  <div class="intro__conteudo">            ← coluna centralizada
    <div class="intro__simbolo"><img></div>
    <h1 class="intro__titulo">SERLABS</h1>
    <p class="intro__subtitulo">Sistema de Agendamento de Laboratórios</p>
    <nav class="intro__acoes">             ← os dois botões-link
```

**Regras:**
- Importe as imagens com `import simbolo from '@/shared/assets/brand/logo-simbolo.svg'` e use em `src={simbolo}`.
- Imagens decorativas recebem `alt=""` (texto alternativo vazio), para o leitor de tela pular. O símbolo também é decorativo, porque o nome "SERLABS" já está no `<h1>`.
- O destino dos botões fica numa constante no topo do arquivo: `const LOGIN_PATH = '/login';`. É o mesmo padrão do `LoginPage.jsx`.
- Nomes de classe no padrão do projeto (BEM): `bloco__elemento--modificador` (ex.: `intro__bolhas--esquerda`).
- O CSS usa **só** as variáveis do Passo 2 para cores.

<details>
<summary>Ver solução: index.js</summary>

```js
export { IntroPage } from './IntroPage.jsx';
```
</details>

<details>
<summary>Ver solução: IntroPage.jsx</summary>

```jsx
import bolhasDireita from '@/shared/assets/brand/bolhas-direita.svg';
import bolhasEsquerda from '@/shared/assets/brand/bolhas-esquerda.svg';
import simbolo from '@/shared/assets/brand/logo-simbolo.svg';
import { Button } from '@/shared/ui/Button';
import './IntroPage.css';

// O login é único: o sistema descobre o perfil (Docente, Técnico ou Coordenação) depois de entrar.
const LOGIN_PATH = '/login';

export function IntroPage() {
  return (
    <main className="intro">
      {/* Decoração: alt vazio faz o leitor de tela ignorar */}
      <img className="intro__bolhas intro__bolhas--esquerda" src={bolhasEsquerda} alt="" />
      <img className="intro__bolhas intro__bolhas--direita" src={bolhasDireita} alt="" />

      <div className="intro__conteudo">
        <div className="intro__simbolo">
          <img src={simbolo} alt="" />
        </div>

        <h1 className="intro__titulo">SERLABS</h1>
        <p className="intro__subtitulo">Sistema de Agendamento de Laboratórios</p>

        <nav className="intro__acoes" aria-label="Acessar o sistema">
          <Button to={LOGIN_PATH} variant="light">
            Entrar
          </Button>
          <Button to={LOGIN_PATH} variant="outline">
            Técnico
          </Button>
        </nav>
      </div>
    </main>
  );
}
```
</details>

<details>
<summary>Ver solução: IntroPage.css</summary>

```css
/* Figma: Prototype → Pag_Intro Button (node 92:273), frame de 1920×1080 */
.intro {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 32px 16px 98px; /* o 98px embaixo sobe o conteúdo, como no Figma */
  overflow: hidden; /* as bolhas passam da borda; isso evita rolagem */
  background: linear-gradient(
    65.5deg,
    var(--color-brand-gradient-from) 2%,
    var(--color-brand-gradient-to) 98%
  );
}

/* Bolhas: posicionadas pelo centro (translate -50%) e giradas como no Figma */
.intro__bolhas {
  position: absolute;
  pointer-events: none;
  user-select: none;
}

.intro__bolhas--esquerda {
  top: 170px;
  left: 34px;
  width: 759px;
  height: 793px;
  transform: translate(-50%, -50%) rotate(60.66deg);
}

.intro__bolhas--direita {
  top: calc(100% - 197px);
  left: calc(100% + 44px);
  width: 744px;
  height: 774px;
  transform: translate(-50%, -50%) rotate(-116.36deg);
}

/* Fica na frente das bolhas */
.intro__conteudo {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

/* Caixa = espaço do símbolo já girado. O margin negativo encosta o título como no Figma */
.intro__simbolo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 319px;
  height: 321px;
  margin-bottom: -58px;
}

.intro__simbolo img {
  width: 224px;
  height: 233px;
  transform: rotate(-36.95deg);
}

.intro__titulo {
  color: var(--color-text-strong);
  font-size: 96px;
  font-weight: 500;
  line-height: normal;
  letter-spacing: 0.1em;
}

.intro__subtitulo {
  margin-top: 13px;
  color: #000;
  font-size: 32px;
  font-weight: 400;
  line-height: normal;
}

.intro__acoes {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 13px;
  margin-top: 32px;
}

/* Celular: o Figma só tem desktop; mantemos a mesma composição, menor */
@media (max-width: 720px) {
  .intro__simbolo {
    width: 200px;
    height: 201px;
    margin-bottom: -36px;
  }

  .intro__simbolo img {
    width: 140px;
    height: 146px;
  }

  .intro__titulo {
    font-size: 48px;
  }

  .intro__subtitulo {
    font-size: 18px;
  }

  .intro__bolhas--esquerda,
  .intro__bolhas--direita {
    width: 400px;
    height: auto;
  }
}
```

> Se o `#000` do subtítulo te incomodar por ser cor "solta": está certo desconfiar! Você pode criar `--color-text-black: #000` no Passo 2. As duas formas passam no review.
</details>

---

### Passo 5: Colocar a Intro na rota `/`
Em `frontend/src/app/App.jsx`:
1. Importe `IntroPage` de `@/pages/intro`.
2. **Apague** a rota provisória de `/` (a que tem o `<div>` com "SERLabs - Frontend" e o comentário sobre a Intro).
3. Coloque `<Route path="/" element={<IntroPage />} />` **dentro** do bloco `<Route element={<PublicOnlyRoute />}>`, junto com `/login`, `/esqueci-senha` e `/registrar`.

**Por que dentro da `PublicOnlyRoute`?** Ela manda quem já está logado direto para o painel. Não faz sentido mostrar "Entrar" para quem já entrou.

<details>
<summary>Ver solução</summary>

```jsx
import { IntroPage } from '@/pages/intro';
// ...

<Route element={<PublicOnlyRoute />}>
  <Route path="/" element={<IntroPage />} />
  <Route path="/login" element={<LoginPage />} />
  <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
  <Route path="/registrar" element={<RegisterPage />} />
</Route>
```
</details>

---

### Passo 6: Testes
**Por quê:** o hook de commit (Husky) roda todos os testes e **bloqueia o commit** se algum falhar. Além disso, teste é o que garante que ninguém quebre a sua tela sem perceber.

1. **Atualize o teste antigo** em `frontend/src/app/App.test.jsx`: o teste `renderiza a página inicial em "/"` procura o texto "SERLabs - Frontend", que não existe mais. Troque para procurar o título **SERLABS**. Adicione também um teste: **logado** e abrindo `/`, vai para o painel. Use a função `loginAs` que já existe no arquivo.
2. **Crie** `frontend/src/pages/intro/IntroPage.test.jsx` testando:
   - aparece o título `SERLABS` (como heading) e o subtítulo;
   - os links **Entrar** e **Técnico** apontam para `/login`;
   - clicar em **Entrar** mostra a tela de login (dica: `MemoryRouter` com uma rota `/login` "de mentira").

<details>
<summary>Ver solução: App.test.jsx (só o que muda)</summary>

```jsx
  it('renderiza a Intro em "/"', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
  });
```

E dentro do `describe('painel', ...)`:
```jsx
    it('quem já está logado e abre "/" vai para o painel', () => {
      loginAs('DOCENTE');
      renderAt('/');
      expect(screen.getByRole('heading', { name: 'Painel do Docente' })).toBeInTheDocument();
    });
```
</details>

<details>
<summary>Ver solução: IntroPage.test.jsx</summary>

```jsx
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { IntroPage } from './IntroPage.jsx';

function renderIntro() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<IntroPage />} />
        <Route path="/login" element={<h1>Tela de login</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IntroPage', () => {
  it('mostra o título e o subtítulo', () => {
    renderIntro();
    expect(screen.getByRole('heading', { name: 'SERLABS' })).toBeInTheDocument();
    expect(screen.getByText('Sistema de Agendamento de Laboratórios')).toBeInTheDocument();
  });

  it('Entrar e Técnico levam para o login', () => {
    renderIntro();
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Técnico' })).toHaveAttribute('href', '/login');
  });

  it('clicar em Entrar abre o login', () => {
    renderIntro();
    fireEvent.click(screen.getByRole('link', { name: 'Entrar' }));
    expect(screen.getByRole('heading', { name: 'Tela de login' })).toBeInTheDocument();
  });

  it('as imagens decorativas não aparecem para leitores de tela', () => {
    renderIntro();
    // alt="" tira a imagem da árvore de acessibilidade
    expect(screen.queryAllByRole('img')).toHaveLength(0);
  });
});
```
</details>

---

### Passo 7: Conferir antes de commitar
Rode **dentro de `frontend/`**:

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run format:check
```

```bash
npm run build
```

Se o `format:check` reclamar, rode `npm run format` e confira o que mudou.

Depois rode a verificação completa **na raiz do repositório**:

```bash
npm run verify
```

#### Conferência visual (obrigatória)
Com o `npm run dev` rodando, abra `http://localhost:5173/` e compare com o [frame do Figma](https://www.figma.com/design/hkyr3BQVO4FBNuNOPr52YV/SERLabs?node-id=92-273):

- [ ] Em **1920 × 1080** (F12 → ícone de celular → "Responsive" → 1920 × 1080), a tela fica igual ao Figma, **sem** as faixas cinza.
- [ ] Em **375 × 812** (celular), tudo aparece, nada é cortado e **não existe rolagem para o lado**.
- [ ] Mouse em cima dos botões: eles crescem um pouco.
- [ ] **Tab** no teclado: o foco passa por Entrar e depois Técnico, com o contorno visível; **Enter** abre o login.
- [ ] Clicar em Entrar ou Técnico abre `/login`.
- [ ] Entrar com uma conta de teste (ver `COMO_RODAR.md`) e depois abrir `/`: vai direto para o painel.
- [ ] As telas `/login` e `/registrar` continuam iguais a antes.
- [ ] O console do navegador (F12 → Console) não mostra erros.

---

### Passo 8: Commit, push e PR
Faça commits pequenos e com mensagem no padrão do projeto (`tipo(escopo): descrição`):

```bash
git add frontend/fileMock.cjs frontend/package.json
git commit -m "test(frontend): mapeia imagens no Jest"
```

```bash
git add frontend/src/app/styles/global.css frontend/src/shared/ui/Button
git commit -m "feat(frontend): adiciona variantes light/outline e link ao Button"
```

```bash
git add frontend/src/pages/intro frontend/src/app
git commit -m "feat(frontend): cria a tela de Intro na rota /"
```

```bash
git push -u origin feat/T30-tela-intro
```

Abra o PR para a **`develop`** com:
- **Título:** `feat(frontend): tela de Intro`
- **Descrição:** o que foi feito, prints em 1920 × 1080 e em celular, como testar e o checklist do Passo 7 marcado.
- Marque o líder do front como revisor.
- No `PLANO_IMPLEMENTACAO_FRONTEND.md`, seção 6 (Backlog), marque a **Intro (A2)** como ✅ feita.

---

## 4. Erros comuns (e como resolver)

| Problema | Causa provável | Solução |
|----------|----------------|---------|
| Teste quebra com `SyntaxError` apontando para o `.svg` | Faltou o Passo 1 | Confira o `fileMock.cjs` e a ordem no `moduleNameMapper` |
| As bolhas aparecem pretas e fortes | Você trocou o arquivo ou adicionou `fill`/`opacity` no CSS | Use os SVGs de `shared/assets/brand` sem mexer |
| Aparece uma barra de rolagem horizontal | Faltou `overflow: hidden` no `.intro` | Adicione no `.intro` |
| O botão branco fica azul no hover | A regra antiga `.ui-button:hover` venceu | Sobrescreva o `background` no hover das variantes (Passo 3) |
| Os botões estão sublinhados | Link tem sublinhado por padrão | `text-decoration: none` no `.ui-button` |
| O login ou o cadastro mudou de cara | Você alterou o CSS base do `.ui-button` | Só *adicione* regras das variantes; a `primary` não tem CSS novo |
| `heading SERLABS` não encontrado no teste | O título não é `<h1>` ou tem texto a mais | Use `<h1 className="intro__titulo">SERLABS</h1>` |
| Quem está logado ainda vê a Intro | A rota `/` ficou fora da `PublicOnlyRoute` | Passo 5 |
| `Failed to resolve import "@/pages/intro"` | Faltou o `index.js` da pasta | Passo 4 |
| O commit é bloqueado | O Husky rodou os testes ou o lint e algo falhou | Leia o erro no terminal, corrija e tente de novo. **Nunca** use `--no-verify` |

---

## 5. Critério de pronto (Definition of Done)

- [ ] A rota `/` mostra a Intro igual ao Figma (desktop) e adaptada no celular.
- [ ] Entrar e Técnico são links para `/login`; quem já está logado e abre `/` vai para o painel.
- [ ] O `Button` ganhou `variant` e `to` **sem mudar** o visual do login, do cadastro e do botão Sair.
- [ ] Nenhuma cor "solta" nova fora do `:root` (exceto o `#000` do subtítulo, se você preferir).
- [ ] Nenhum link temporário do Figma e nenhuma biblioteca nova no `package.json`.
- [ ] Testes novos (`Button.test.jsx`, `IntroPage.test.jsx`) e `App.test.jsx` atualizado, tudo passando.
- [ ] `npm run verify` na raiz passando.
- [ ] PR aberto para a `develop` com prints e checklist.

---

## 6. Depois desta tarefa
Se gostou, a próxima tarefa natural é a **tela de Loading** (Pag_Loading, node `98:358`): o mesmo símbolo, grande e animado. Ela está no backlog do `PLANO_IMPLEMENTACAO_FRONTEND.md`, seção 6. Ainda falta o time definir **como** o logo se mexe.
