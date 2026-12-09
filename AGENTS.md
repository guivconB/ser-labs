# AGENTS.md — SERLabs

Contexto para quem trabalha no projeto com uma ferramenta de IA (Claude Code, Cursor, Copilot, Antigravity e outras). Vale também como resumo para pessoas.

## 1. O que é

**SERLabs** é o Sistema de Agendamento e Gestão de Laboratórios Acadêmicos (áreas de Saúde e TI): evita conflito de reservas, controla aprovações, aulas, relatórios e inventário. Perfis: `DOCENTE`, `TECNICO`, `COORDENACAO` e `ADMIN` (administrador do sistema, oculto para os outros perfis). É multi-instituição e multi-unidade: cada conta, laboratório, turma e reserva pertence a uma unidade, e o front manda o cabeçalho `X-Unidade-Id`. O MVP **não** tem QR Code, acesso de alunos nem app mobile nativo.

- **Frontend (`frontend/`):** React 19 + Vite + JavaScript, em **Feature-Sliced Design** (`app/`, `pages/`, `widgets/`, `features/`, `entities/`, `shared/`). Fala **só com o backend real**: não existem mocks, e o `npm run verify` reprova se alguém reintroduzir.
- **Backend (`backend/`):** Node.js + Express 5 (ES Modules) em **MVC** (`routes/`, `controllers/`, `services/`, `models/`, `middlewares/`), MySQL com `mysql2`, JWT + `bcrypt`, uploads com `multer`, datas com `luxon`, Swagger em `/api-docs` e testes com Jest.
- **Qualidade:** ESLint + Prettier + Husky + `lint-staged`, Docker Compose para o banco, hook de verificação em `.agents/` e `npm run verify` na raiz.

## 2. Comandos

- **Raiz:** `npm test`, `npm run test:integration` (sobe o MySQL de teste) e `npm run verify` (segredos, lint, formatação, testes, build, audit e a checagem de mocks).
- **Backend (`backend/`):** `npm run dev`, `npm test`, `npm run test:all`, `npm run test:coverage`, `npm run db:test:up`, `npm run db:seed` (contas e dados de teste), `npm run admin:criar` (nova conta `ADMIN`), `npm run lint`.
- **Frontend (`frontend/`):** `npm run dev`, `npm run build`, `npm test`, `npm run lint`.

## 3. Onde está cada coisa

| Preciso de...                                                 | Leia                                                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Fluxo de trabalho, regras de branch e de PR, arquitetura FSD  | [`ONBOARDING.md`](./ONBOARDING.md)                                                                                              |
| Subir o banco, o backend e o front e testar de ponta a ponta  | [`COMO_RODAR.md`](./COMO_RODAR.md)                                                                                              |
| Contas padrão de cada perfil, seeds e como criar usuários     | [`COMO_RODAR.md`](./COMO_RODAR.md), seção "Contas padrão e dados de teste"                                                      |
| Escrever testes e as armadilhas conhecidas                    | [`TESTES.md`](./TESTES.md)                                                                                                      |
| Banco, Docker e migrations                                    | [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md)                                                                                      |
| O que o backend já tem, o que falta e as decisões             | [`BACKLOG_BACKEND.md`](./BACKLOG_BACKEND.md)                                                                                    |
| Telas, decisões de produto e status do front                  | [`PLANO_IMPLEMENTACAO_FRONTEND.md`](./PLANO_IMPLEMENTACAO_FRONTEND.md) e [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md) |
| Conformidade com a LGPD (consentimento e direitos do titular) | [`LGPD.md`](./LGPD.md)                                                                                                          |
| Acessibilidade, VLibras e como manter                         | [`ACESSIBILIDADE.md`](./ACESSIBILIDADE.md)                                                                                      |
| Contrato exato de cada rota                                   | Swagger (`/api-docs`) com o backend no ar                                                                                       |

## 4. Diretrizes

1. **Antes de codar,** leia o `ONBOARDING.md` e o `BACKLOG_BACKEND.md`, para não duplicar trabalho nem sair do escopo do MVP.
2. **Arquitetura:** respeite FSD no front e MVC no back. Nunca reintroduza mocks (`*.mock.*`).
3. **Antes de concluir,** rode `npm run verify`.
4. **Uma tarefa, uma branch, um PR.** Para trazer a `develop` a um PR já revisado, use merge, não rebase. Mudou o `schema.sql`? Crie a migration em `backend/db/migrations/` no mesmo PR e avise o time. Mudou um seed (`backend/db/seeds/`)? Atualize a tabela de contas do `COMO_RODAR.md` e o teste `seedHomologacao.int.test.js`.
5. **Mudou um contrato** (rota, tabela, regra)? Atualize o Swagger e o `BACKLOG_BACKEND.md` no mesmo PR.
6. **Escreva documentação que qualquer pessoa do time consiga ler.** Não cite conversas, prompts, IDs de sessão nem arquivos que só existem no seu computador, e não use caminhos absolutos como `C:\...` ou `file:///...`. Cite o PR, a branch ou o arquivo do repositório.
7. **Telas e componentes novos:** cores pelas variáveis do `global.css` e foco de teclado preservado (veja o `ACESSIBILIDADE.md`). Dado pessoal novo pede atenção à LGPD (veja o `LGPD.md`).
