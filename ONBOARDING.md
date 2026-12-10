# 📚 Guia de Onboarding e Desenvolvimento - SERLabs

Bem-vindo ao time de desenvolvimento do **SERLabs**!

Se você está lendo isso, provavelmente está se preparando para colocar a mão no código. Sabemos que entrar em um projeto moderno de React com várias tecnologias ao mesmo tempo pode parecer assustador no começo. **Não se preocupe!** Este projeto foi configurado com "rodinhas na bicicleta". Muitas ferramentas estão aqui para trabalhar _por você_ e evitar que você cometa erros.

Este guia foi feito para explicar de forma simples como as nossas tecnologias funcionam, como é o nosso fluxo de trabalho e onde você deve colocar cada pedaço de código.

---

## 🛠️ 1. As Nossas Ferramentas de Qualidade (A "Mágica")

Nós usamos três ferramentas principais para garantir que o código de todo mundo fique padronizado, bonito e sem erros bobos. Você não precisa ter medo delas, elas são suas amigas:

- **Prettier:** É o nosso "formatador oficial". Ele garante que a indentação (os espaços), o uso de aspas e as quebras de linha fiquem sempre iguais para todo mundo.
  - _Como afeta você:_ Você não precisa se preocupar em alinhar o código perfeitamente. Como temos um arquivo na pasta `.vscode` (na raiz do repositório), **toda vez que você salvar o arquivo (Ctrl + S), o Prettier vai organizar o seu código automaticamente.**
    - _Importante:_ abra a **pasta raiz** do projeto (`ser-labs`) no VS Code e instale as extensões recomendadas (**Prettier** e **ESLint**) quando o editor sugerir.
- **ESLint:** É o nosso "revisor automático". Ele lê o seu código JavaScript/React e avisa se você escreveu uma variável e esqueceu de usar, ou se quebrou alguma regra do React. Ele vai grifar o erro de vermelho no seu editor.
- **Husky & Lint-Staged:** O Husky é o "guarda de trânsito" do Git. Quando você tentar salvar o seu trabalho usando o comando `git commit`, o Husky vai parar tudo por um segundo. Ele vai olhar apenas os arquivos que você alterou e vai tentar consertá-los automaticamente. **Se o terminal gritar vermelho no commit, respire, leia o erro, conserte e tente de novo!**

---

## ⚛️ 2. Tecnologias Base

### React (via Vite)

O React substitui a forma tradicional de fazer HTML. Em vez de escrever páginas gigantes, nós criamos "Componentes" (como blocos de Lego) e os juntamos.

**Exemplo prático de como transformar HTML em React:**

_Antes (HTML normal repetitivo):_

```html
<button class="btn-azul">Salvar Reserva</button>
<button class="btn-azul">Confirmar Laboratório</button>
```

_Depois (React):_ Nós criamos o bloco UMA vez...

```jsx
// Arquivo: Button.jsx
export function Button({ texto }) {
  return <button className="btn-azul">{texto}</button>;
}
```

E usamos ele várias vezes passando a propriedade (props):

```jsx
// Na sua Tela:
import { Button } from "./Button";

export function MinhaTela() {
  return (
    <div>
      <Button texto="Salvar Reserva" />
      <Button texto="Confirmar Laboratório" />
    </div>
  );
}
```

### React Router DOM

Como somos uma _Single Page Application_ (SPA), a página nunca recarrega. Em vez de usar as famosas âncoras do HTML (`<a href="/login">`), usamos componentes especiais do Router para trocar a URL instantaneamente sem a tela piscar.

```jsx
import { Link } from "react-router-dom";

// Errado (vai recarregar a página inteira e perder os dados):
// <a href="/calendario">Ir para o Calendário</a>

// Certo (Troca de tela na velocidade da luz):
<Link to="/calendario">Ir para o Calendário</Link>;
```

---

## 🏗️ 3. Onde eu coloco o meu código? (Arquitetura FSD)

Nós usamos uma arquitetura chamada **Feature-Sliced Design (FSD)**. A ideia dela é organizar o código não pelo "tipo" de arquivo, mas sim pelo que ele significa para o negócio.

Dentro da pasta `frontend/src`, pense nas pastas como uma pirâmide (de cima para baixo). **A regra de ouro é: Uma camada de cima pode importar coisas de baixo, mas as de baixo NUNCA podem importar coisas de cima.**

1. **`app/`:** O coração. Aqui ficam as configurações globais e inicialização das rotas. Você raramente vai mexer aqui.
2. **`pages/`:** As páginas inteiras (ex: Tela de Login). É aqui que você junta todos os blocos de baixo.
3. **`widgets/`:** Blocos grandes de uma página (ex: O Header inteiro do site, contendo a logo e o menu).
4. **`features/`:** Funcionalidades que entregam valor (ex: O formulário de pedir uma reserva).
5. **`entities/`:** Entidades de negócio puro. (ex: O cartãozinho que exibe a foto do usuário `UserCard`).
6. **`shared/`:** A base da pirâmide. Aqui ficam os botões genéricos, inputs, funções de formatar data. É o código mais "burro" e reutilizável.

**Exemplo da regra de ouro na prática:**

```jsx
// ✅ CERTO: A página (camada 2) usando um botão (camada 6)
import { Button } from "@/shared/ui/Button";

// ❌ ERRADO: O botão (camada 6) não pode saber que existe uma tela de Login!
import { LoginData } from "@/pages/Login";
```

---

## 🔄 4. O Nosso Fluxo de Trabalho (Workflow)

Se você vai fazer uma funcionalidade nova, siga este passo a passo:

1. **Atualize sua máquina:** Vá para a branch `develop` (é dela que toda tarefa sai) e puxe as atualizações:
   ```bash
   git pull origin develop
   ```
2. **Crie sua Branch:** Nunca trabalhe direto na `develop` nem na `main`. Crie uma branch com o número da tarefa do [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md):
   ```bash
   git checkout -b feat/41-editar-dados-usuario
   ```
3. **Pense em "Componentes":** Antes de codar, olhe para o protótipo. O que é um botão repetido? O que é um título? Crie pequenos componentes na pasta `shared/ui` primeiro.
4. **Codifique e Salve:** Vá construindo e aperte `Ctrl + S`. Veja a tela formatando sozinha.
5. **Commit:** Quando fechar um raciocínio, salve. Se der erro no terminal, leia a mensagem, corrija e comite novamente:
   ```bash
   git add .
   git commit -m "feat: cria botão primário da aplicação"
   ```
6. **Verifique tudo antes de subir:** Na raiz do repositório, rode:
   ```bash
   npm run verify
   ```
7. **Pull Request:** Mande o código pro GitHub e abra um PR para revisão.

### Regras do time para branches e PRs

- **Uma tarefa → uma branch → um PR.** Não misture assuntos. Usuários, reservas, relatórios e testes de infraestrutura são PRs separados: cada um é revisado mais rápido, e um problema num deles não trava os outros.
- **A descrição do PR é o registro do que entrou.** Quando o código mudar durante a revisão, atualize a descrição (endpoints, regras, mudanças no banco). Em _squash merge_ ela vira a mensagem do commit.
- **PR já revisado: traga a `develop` com merge, não com rebase.**
  ```bash
  git fetch origin
  git merge origin/develop
  ```
  O rebase reescreve o histórico e o revisor perde o que já conferiu. Uma branch nova de refatoração sai da `develop` atualizada, **não** da branch de um PR anterior, para não carregar os commits dele.
- **Mexeu no `backend/db/schema.sql`?** O MySQL só roda esse arquivo na primeira vez que o volume é criado. Crie no mesmo PR a migration em `backend/db/migrations/` (e a linha dela no [`README` das migrations](./backend/db/migrations/README.md)), para quem já tem o banco atualizar sem perder dados. Avise no PR e no grupo. Detalhes no [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md).
- **Mexeu num seed (`backend/db/seeds/`)?** Mantenha o seed idempotente (`INSERT IGNORE` ou `NOT EXISTS`, sem sobrescrever o que já existe), atualize a tabela de contas do [`COMO_RODAR.md`](./COMO_RODAR.md) e o teste `backend/tests/integration/seedHomologacao.int.test.js`. Senha de seed é pública: nunca coloque conta de seed no `schema.sql` além da Coordenação que já está lá.
- **Várias pessoas ou IAs trabalhando ao mesmo tempo?** Cada uma na sua pasta, com `git worktree`, e ninguém faz `checkout` na pasta principal:
  ```bash
  git worktree add ../ser-labs-minha-tarefa -b feat/minha-tarefa origin/develop
  ```
  Combine antes quais pastas de código cada uma pode alterar, para não haver conflito.

---

### Onde achar as tarefas e o contexto de produto

- **O que fazer:** a lista numerada de tarefas, feitas e em aberto, está no [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md). Pegue uma, abra a branch e cite o número (`#25`, `#29`...) no PR.
- **Perfis do sistema:** `DOCENTE`, `TECNICO`, `COORDENACAO` e `ADMIN` (perfil oculto de administrador do sistema, que atravessa unidades e não solicita nem aprova reservas). Nenhuma rota da API cria `ADMIN`: no ambiente local existe a conta padrão `administrador@serlabs.edu.br`, e as outras saem do `npm run admin:criar` no backend.
- **Contas para testar:** depois de subir o banco, rode `npm run db:seed` em `backend/` e use as contas de cada perfil listadas no [`COMO_RODAR.md`](./COMO_RODAR.md) (seção "Contas padrão e dados de teste"). Usuários novos são criados pela Coordenação em **Gestão → Usuários**, não existe cadastro público.
- **Multi-unidade:** toda conta, laboratório, turma e reserva pertence a uma unidade, e o frontend manda o cabeçalho `X-Unidade-Id`. Ao criar uma consulta nova no backend, filtre por `unidade_id`.
- **Fora do escopo:** mensagens internas (chat) e Metas foram removidas; o reporte de avarias está em stand-by. Não comece essas frentes sem alinhar com a liderança.

## 🎨 5. Como ver o Figma

Todas as telas estão no arquivo **SERLabs** do Figma:  
https://www.figma.com/design/hkyr3BQVO4FBNuNOPr52YV/SERLabs

Para abrir, você precisa estar logado numa conta do Figma que **recebeu o convite** do arquivo. Se aparecer erro de permissão, peça o convite para o líder do time.

**Indo direto para uma tela:** cada tela (frame) tem um _node-id_, como `358:763`. Troque o `:` por `-` e coloque no fim do link:

```text
https://www.figma.com/design/hkyr3BQVO4FBNuNOPr52YV/SERLabs?node-id=358-763
```

A lista de telas com os node-ids está na seção 1 do [`PLANO_IMPLEMENTACAO_FRONTEND.md`](./PLANO_IMPLEMENTACAO_FRONTEND.md) e no inventário do [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md).

**Pegando medidas, cores e fontes:** clique no elemento e olhe o painel da direita (aba **Dev Mode** ou **Inspect**).

- ✅ Use os **valores** (tamanho, cor, fonte, espaçamento), de preferência pelas variáveis que já existem no `global.css`.
- ❌ **Não copie o código que o Figma gera.** Ele usa `position: absolute` em tudo e quebra em outras telas. Monte com flexbox/grid, como o resto do projeto.

---

## 🛡️ 6. Verificação Local (`npm run verify`)

O script [`scripts/verify.mjs`](./scripts/verify.mjs) roda todas as checagens de segurança e qualidade de uma vez:

| Etapa                 | O que verifica                                                       |
| :-------------------- | :------------------------------------------------------------------- |
| Varredura de segredos | Senhas, tokens, chaves de API e arquivos `.env` que iriam para o Git |
| `lint`                | Regras do ESLint                                                     |
| `format:check`        | Se o código está formatado pelo Prettier                             |
| `test`                | Testes automatizados com **Jest** (`*.test.jsx`)                     |
| `build`               | Se o projeto compila                                                 |
| `npm audit`           | Dependências com vulnerabilidades conhecidas (nível alto ou crítico) |

- O backend entra automaticamente na verificação assim que tiver um `package.json` com esses scripts.
- Falso positivo na varredura de segredos? Adicione o comentário `verify-ignore-secret` na linha.
- **Assistentes de IA (Cursor, Copilot, Cline, etc.):** Instrua ou configure sua IA para sempre rodar `npm run verify` no terminal após fazer alterações no código. Isso evita enviar código quebrado para o repositório.

---

### Dicas Finais para Iniciantes no React

- **Tudo é um componente:** No HTML normal a gente repete muito código. No React, se algo se repete, vira um componente e você o "invoca" várias vezes.
- **`class` vs `className`:** No HTML usamos `class="minha-div"`. No React, como é JavaScript, você é **obrigado** a usar `className="minha-div"`. O ESLint vai te avisar se você esquecer!
- **Leia o erro:** Travou numa tela vermelha de erro? A primeira linha do erro geralmente diz o arquivo e a linha onde o problema aconteceu.
- **Peça Ajuda:** Travou por mais de 30 minutos na mesma coisa? Chame a equipe. Trabalhamos juntos!

**Feliz codificação!** 🚀
