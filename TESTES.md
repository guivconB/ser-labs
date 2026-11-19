# 🧪 Guia de Testes do SERLabs

Este guia explica **como rodar** os testes, **como eles estão organizados** e **como escrever novos**.

> Pré-requisito: Node.js **20.19+** (recomendado 22, veja `.nvmrc`). Na Node 18 o Jest até roda, mas ESLint, Vite e Babel não.

---

## ⚡ Comandos

| Onde | Comando | O que faz | Precisa de banco? |
| :--- | :--- | :--- | :--- |
| raiz | `npm test` | Testes rápidos do backend **e** do frontend (é o que o pre-commit roda) | Não |
| raiz | `npm run test:integration` | Sobe o MySQL de testes e roda a integração do backend | Docker |
| `backend/` | `npm test` | Testes unitários e de API | Não |
| `backend/` | `npm run test:watch` | O mesmo, reexecutando a cada alteração | Não |
| `backend/` | `npm run test:coverage` | O mesmo, com relatório de cobertura (falha se ficar abaixo do mínimo) | Não |
| `backend/` | `npm run db:test:up` / `db:test:down` | Liga / remove o MySQL de testes | Docker |
| `backend/` | `npm run test:integration` | Testes contra o MySQL real | Docker |
| `backend/` | `npm run test:all` | Tudo junto | Docker |
| `frontend/` | `npm test` / `test:watch` / `test:coverage` | Testes de componentes React | Não |

O relatório de cobertura fica em `backend/coverage/` e `frontend/coverage/` (abra o `lcov-report/index.html`).

---

## 🧱 Como o backend é testado

Três camadas, da mais rápida para a mais realista:

```
backend/tests/
├── unit/          Uma peça isolada; as dependências são falsas.
│   ├── middlewares/   auth (JWT) e perfis
│   ├── services/      regras: senha temporária, login, token
│   ├── models/        o que é enviado ao banco (parâmetros, colunas expostas)
│   └── config/        pool do MySQL e validação do .env
├── api/           Requisições HTTP reais (supertest) contra o app Express.
│                  Rotas, middlewares, controllers, service, bcrypt e JWT rodam de verdade;
│                  só o userModel é falso.
├── integration/   Tudo de verdade, inclusive o MySQL. Nada é mockado.
├── helpers/       tokenFor()/bearer() para autenticar; buildUser() e mysqlError() para montar dados.
└── setup/         Variáveis de ambiente dos testes e configuração do banco de testes.
```

**Por que três camadas?** Cada uma pega um tipo de erro diferente:

- **unit**: lógica errada numa função (ex.: login aceitando usuário desativado).
- **api**: peças certas ligadas errado (ex.: rota sem `roleMiddleware`, status HTTP trocado).
- **integration**: o que mock nenhum consegue garantir: SQL que não roda no schema atual, código de erro do MySQL diferente do esperado, seed com senha errada.

### O banco de testes

O `docker-compose.yml` tem um serviço `db-test` separado do banco de desenvolvimento:

- só sobe com `--profile test`, então `docker compose up -d` continua igual;
- porta **3307** e banco **`serlabs_test`**: o banco `serlabs_db` nunca é tocado;
- dados em memória (`tmpfs`): todo restart recria o banco a partir do `schema.sql`;
- trava de segurança: os testes se recusam a rodar em banco cujo nome não termina com `_test`.

Para usar outra porta ou outro servidor, defina `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USER`, `TEST_DB_PASSWORD` ou `TEST_DB_NAME`.

O `TEST_DB_PORT` vale para os dois lados: o `docker-compose.yml` usa essa variável para publicar o `db-test` e os testes usam a mesma variável para se conectar. Exemplo, se a `3307` estiver ocupada:

```bash
TEST_DB_PORT=3309 npm run db:test:up
TEST_DB_PORT=3309 npm run test:integration
```

> O banco de desenvolvimento (`DB_PORT`, padrão `3306`) e o de testes (`TEST_DB_PORT`, padrão `3307`) precisam estar em portas diferentes. Se você tem MySQL instalado no Windows ocupando a `3306`, use `DB_PORT=3308` para o desenvolvimento, **nunca `3307`**.
>
> Comparação completa entre os dois bancos, mapeamento de portas e diagnóstico: [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md#-3-os-dois-bancos-do-projeto).

---

### Aplicar migration em banco já existente

`backend/db/schema.sql` só é executado na criação inicial do volume. Para atualizar um banco persistente criado antes da outbox, aplique a migration versionada **uma vez**. No banco `db` do Docker Compose, a partir da raiz do repositório, copie o SQL para o container e abra o cliente MySQL; informe a senha no prompt interativo:

```bash
docker compose cp backend/db/migrations/2026-11-11_notification_outbox.sql db:/tmp/2026-11-11_notification_outbox.sql
docker compose exec db mysql --user=root --password serlabs_db
```

No prompt do MySQL, execute:

```sql
SOURCE /tmp/2026-11-11_notification_outbox.sql;
```

Não coloque a senha na linha de comando. A migration não é idempotente: não a execute se `notification_outbox` já existir. Bancos novos recebem a tabela por `backend/db/schema.sql` e não precisam dessa migration.

O banco descartável `db-test` é recriado a partir do schema inicial. Para carregá-lo com o schema atualizado, dentro de `backend/` execute `npm run db:test:down` e depois `npm run db:test:up`; isso remove somente o container de testes.

---

## ✍️ Escrevendo testes no backend

O backend usa **ES Modules nativo** (sem Babel). A única diferença prática em relação aos exemplos comuns de Jest é **como fazer mock de um módulo**:

```js
import { jest } from '@jest/globals'; // em ESM, `jest` precisa ser importado

// 1. Registre o mock ANTES de importar o código que o usa...
jest.unstable_mockModule('../../src/models/userModel.js', () => ({
  findById: jest.fn(),
  // ...todas as funções exportadas que o código usa
}));

// 2. ...e só depois importe, com `await import`.
const userModel = await import('../../src/models/userModel.js');
const { default: app } = await import('../../src/app.js');
```

> `jest.mock()` + `import` no topo **não funciona** em ESM: o import roda antes do mock.
> O nome "unstable" é do Jest; é a API oficial e documentada para mock em ESM.

Regras da casa:

- **Mocks são zerados antes de cada teste** (`resetMocks`). Prepare o retorno dentro do próprio teste.
- **Faça mock na fronteira, não no meio.** Nos testes de API o mock é o `userModel`; o service e o bcrypt rodam de verdade.
- **Autenticação:** use `bearer({ id, perfil })` de `tests/helpers/auth.js`. Não escreva tokens à mão.
- **Erros do MySQL:** use `mysqlError('ER_DUP_ENTRY')` de `tests/helpers/factories.js`.
- **Integração:** crie usuários com email terminando em `@teste-integracao.serlabs`; a limpeza apaga só esses.
- **Teste o caso que passaria por engano.** Ex.: para provar que usuário desativado não loga, use a senha **correta**; com a errada o teste passaria mesmo sem a regra.

Nova rota? O mínimo esperado em `tests/api/`: o caminho feliz, 401 sem token, 403 para cada perfil sem permissão, 400 para cada validação, 404 e 500.

- **Matriz de permissões** (`tests/api/permissoes.api.test.js`): lê todas as rotas de `src/routes/` e confere 401, 403 e senha temporária em cada uma. Rota nova que não estiver na `MATRIZ` quebra o teste, então ao criar a rota diga ali quem pode acessá-la.
- **Cobertura por arquivo:** além do mínimo do backend somado (90% de linhas), cada arquivo de `src/` precisa de pelo menos 80% de linhas e funções e 50% de branches. Arquivo novo sem teste não passa no `npm run test:coverage` nem no CI.
- **Validação x banco:** se a rota grava texto ou número, teste o maior valor que a coluna aceita e o primeiro que ela recusa. O segundo tem que dar 400 na validação, não 500 no MySQL (veja `tests/integration/turmas.int.test.js`).

---

## ⚛️ Escrevendo testes no frontend

- Arquivo `*.test.jsx` **ao lado** do componente (padrão FSD).
- Babel + jsdom + Testing Library; `jest.mock()` funciona normalmente aqui.
- Imports com `@/` e arquivos `.css` já são resolvidos pela configuração do Jest.
- Busque elementos como o usuário enxerga: `getByRole`, `getByLabelText`. Evite seletores de CSS.

### Armadilhas conhecidas (o teste passa, o navegador não)

Todas já custaram tempo em revisões. Quando o teste cobre foco, horário ou configuração, **confira também no navegador**.

- **Foco de botão desabilitado.** No navegador, um botão que vira `disabled` com o foco nele **perde o foco**. O jsdom não reproduz isso, então o teste passa mesmo com o bug. Se a tela desativa algo logo depois de um clique, teste no navegador (sem isso, o foco cai no `body` e quem usa teclado se perde).
- **Clique feito por script não move o foco.** `fireEvent.click` e `element.click()` não focam o elemento como um clique real. O `@testing-library/user-event` **não está instalado** no projeto: para testar foco, chame `.focus()` antes ou valide no navegador.
- **`useToast` precisa do `ToastProvider`.** Fora dele o hook lança erro. Envolva o componente testado em `<ToastProvider>` (veja `GestaoUsuarios.test.jsx`).
- **No Jest, o `env.js` é trocado por `env.jest.js`.** Por isso um código que depende de `env.dev` pode passar no teste e nunca funcionar no navegador (foi o que aconteceu com o aviso de acessibilidade do `Switch`). Ao mexer em `env`, atualize os dois arquivos e confira no navegador.
- **Fuso e horário.** Para testar data e hora em outro fuso, mude `process.env.TZ` **dentro do processo do Node**; no Windows, mudar o fuso do sistema não adianta. Testes que usam "agora + 1 hora" quebram depois das 23h: use uma data fixa ou `jest.useFakeTimers().setSystemTime(...)`.

---

## 🔒 Onde os testes rodam automaticamente

| Momento | O que roda |
| :--- | :--- |
| `git commit` (Husky) | lint-staged do frontend + `npm test` da raiz (sem banco, ~3 s) |
| `npm run verify` | lint, format, test e build de cada projeto |
| Pull Request / push em `develop` e `main` (GitHub Actions) | lint, testes com cobertura mínima e integração com MySQL real |
