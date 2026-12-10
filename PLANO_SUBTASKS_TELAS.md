# 🧩 Plano de subtasks: telas do SERLabs

Complemento do [`PLANO_IMPLEMENTACAO_FRONTEND.md`](./PLANO_IMPLEMENTACAO_FRONTEND.md). Lá ficam as decisões de produto (seção 0), o mapa do Figma e o dashboard (blocos A–F). **Aqui** ficam as subtasks de todas as outras telas.
Investigação feita em **03/11/2026** sobre a `develop` (`e550bea`, já com o PR #12 do `feat/dashboard-base`). **Atualizado em 16/11/2026**: status dos componentes (seção 2), Wizard completo W1–W9 (3.2), gestão de usuários (3.8) e backend de permissões RBAC. **Atualizado em 02/12/2026**: pedidos do cliente #27 a #31 entregues no Wizard, telas novas do perfil `ADMIN` (gestão de unidades), tutoriais guiados e importação de turmas por CSV.

> **Atenção (15/11/2026):** os mocks foram eliminados (PR #80) e as telas já usam o backend real. Os trechos "Dados mockados" e as subtasks de mock (K2, V1, X3, H4 e semelhantes) descrevem o **plano original**; o contrato real das rotas está no Swagger (`/api-docs`). A coluna **Status** do inventário abaixo está atualizada. O que ficou fora do MVP está em [`BACKLOG_BACKEND.md`](./BACKLOG_BACKEND.md), seção 6.

**Regras deste documento**

- A **seção 0 do plano** vale mais que o Figma e o README. O que ela não cobre está em **Perguntas em aberto** (seção 7), não foi decidido aqui.
- Nada de aluno, QR Code ou Metas.
- Planejado com **dados mockados**, que já foram eliminados (PR #80): cada tela ganha funções em `entities/*/api` com o endpoint previsto em comentário, igual ao que já existe em `reservaApi.js` e `laboratorioApi.js` (seção 7 do plano).
- Tamanhos iguais aos do plano: **P** (até meio dia), **M** (1 a 2 dias), **G** (3 dias ou mais).
- Figma: arquivo **SERLabs** (`hkyr3BQVO4FBNuNOPr52YV`). Para abrir um node, troque `:` por `-` na URL (`?node-id=343-572`).
- **Imagens:** nada foi baixado do Figma. Cada seção lista as imagens que a tela vai precisar.

**Prefixos das subtasks** (sem colidir com A–F do plano)

| Prefixo | Tela / bloco                                               |
| ------- | ---------------------------------------------------------- |
| `U`     | Componentes compartilhados (`shared/ui`)                   |
| `L`     | Loading                                                    |
| `W`     | Wizard "Agendar Lab"                                       |
| `K`     | Começar / Finalizar aula e feedback                        |
| `V`     | Ver detalhes da reserva                                    |
| `X`     | Solicitação de troca de horário                            |
| `P`     | Painel ao vivo, grade e dashboard do laboratório (Técnico) |
| `Q`     | Fila de aprovação                                          |
| `R`     | Coordenação: relatórios e gestão de usuários               |
| `I`     | Inventário (laboratórios e equipamentos)                   |
| `H`     | Header: configurações, mensagens e notificações            |
| `O`     | Outros estados achados no Figma                            |

---

## 1. Inventário de telas

Legenda do Figma: ✅ completo · 🟡 parcial · 🧱 wireframe · ❌ não existe.

| Tela                                            | Frame(s) e node-id(s)                                                                                                                                       | Perfis                                    |                      Figma                      | Front hoje                                                                                                                                  | Backend hoje                                                                                                                          | Status                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | :---------------------------------------------: | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Intro                                           | `Pag_Intro Button` 92:273                                                                                                                                   | Público                                   |                       ✅                        | ✅ Feita (PR #50)                                                                                                                           | —                                                                                                                                     | Feita (PR #50)                                                          |
| Login / Registro / Esqueci a senha              | 92:289, 110:133, 113:135, 113:160                                                                                                                           | Público                                   |                       ✅                        | ✅ Login, primeiro acesso (`/trocar-senha`), esqueci e redefinir senha (PR #81); o registro público foi removido                            | ✅ `POST /api/users/login`, `/esqueci-senha` e `/redefinir-senha` (PR #62)                                                            | Concluído                                                               |
| **Loading**                                     | `Pag_Loading` 98:358                                                                                                                                        | Todos                                     |                🟡 sem keyframes                 | ✅ `shared/ui/LoadingScreen` (animação CSS nível 2, `prefers-reduced-motion`, atraso mínimo 300 ms, `Suspense`/lazy e `RouteErrorBoundary`) | —                                                                                                                                     | Concluído (tarefa #22, seção 3.1)                                       |
| Painel do Docente                               | `Pag_Principal` 98:378, 263:863, 300:1583, 263:1499                                                                                                         | Docente                                   |                       ✅                        | ✅ Pronto (PR #41, ajustes no PR #46)                                                                                                       | `GET /api/reservations/mine` na `develop`                                                                                             | Concluído (blocos B e C; aula e feedback no PR #78)                     |
| **Wizard Agendar Lab** (4 passos + confirmação) | 195:212, 201:723, 201:923, 217:337, 235:160, 314:588, 306:1835, 457:1578, `Frame 88` 455:226, peças 339:442, 339:553, 201:554, 314:118                      | Docente                                   |  🟡 sem PAP, sem confirmação, sem multi-datas   | ✅ Implementado (W1–W9, PR #59) e ligado ao backend real                                                                                    | `POST /api/reservations` na `develop` (PR #14); `GET /api/areas` e `/api/laboratorios` (PR #10); erros tratados centralmente (PR #56) | Concluído (seção 3.2)                                                   |
| **Começar / Finalizar aula**                    | 263:235 (Começar), 263:1175 (Finalizar), 263:1499 (Começar em verde)                                                                                        | Docente                                   |                       ✅                        | ✅ Integrado com backend real e mock                                                                                                        | `POST /api/reserva-blocos/:id/inicio` e `/fim` prontos                                                                                | Concluído (seção 3.3)                                                   |
| **Modal de feedback**                           | 300:202, 300:907, chips `Frame 247` 358:190                                                                                                                 | Docente                                   |                       ✅                        | ✅ Integrado com backend real e mock                                                                                                        | `POST /api/feedbacks` pronto                                                                                                          | Concluído (seção 3.3)                                                   |
| **Ver detalhes da reserva**                     | Só o botão (`Frame 241` 358:127). Ticket compacto antigo: `Group 4–9` 166:192…166:297                                                                       | Docente (e Técnico na fila)               |                       ❌                        | ✅ `ReservaDetalhesModal`, com cancelamento e download da PAP (PRs #75 e #76)                                                               | `GET /api/reservations/:id` e `/:id/pap` prontos                                                                                      | Concluído (seção 3.4)                                                   |
| **Troca de horário**                            | Só o ícone no bloco ocupado (306:1835) e o texto da legenda (314:588)                                                                                       | Docente                                   |                       ❌                        | Não existe                                                                                                                                  | ✅ `POST/GET /api/trocas` e `PATCH /api/trocas/:id` (tabela `solicitacoes_troca`)                                                     | Concluído (tarefas #7 e #8, seção 3.5)                                  |
| **Painel ao vivo**                              | `Pag_Tecnicos` 343:572, card `Frame 237` 358:375, ponto `Frame 238` 343:729, alertas `Frame 249` 358:316, toggle `Frame 267` 358:740, hover `Frame 2` 5:187 | Técnico, Coordenação                      | 🟡 sem estado de manutenção e sem "Visão Geral" | ✅ `widgets/painel-ao-vivo`, ligado a `GET /api/laboratorios/status-ao-vivo`                                                                | ✅ Pronto (PR #71)                                                                                                                    | Concluído (seção 3.6)                                                   |
| **Dashboard do laboratório**                    | `Pag_Tecnicos` 358:763, filtro `Frame 268` 444:410                                                                                                          | Técnico, Coordenação                      |                       🧱                        | ✅ `widgets/dashboard-laboratorio`                                                                                                          | ✅ `GET /api/laboratorios/:id/dashboard` (PR #71)                                                                                     | Concluído (seção 3.6)                                                   |
| **Fila de aprovação**                           | —                                                                                                                                                           | Técnico, Coordenação                      |                       ❌                        | ✅ `widgets/fila-aprovacoes` (PRs #75 e #76)                                                                                                | `GET /api/reservations?status=` e `PATCH /:id/approve` / `/reject` prontos; o Técnico só recebe a área dele                           | Concluído (seção 3.7)                                                   |
| **Relatórios**                                  | —                                                                                                                                                           | Coordenação                               |                       ❌                        | ✅ `widgets/relatorios-ocupacao`, ligado ao backend                                                                                         | ✅ `GET /api/relatorios/ocupacao`, `/metricas` e `/exportar` (PR #71)                                                                 | Concluído (seção 3.8)                                                   |
| **Gestão de usuários**                          | —                                                                                                                                                           | Coordenação (Técnico só lista)            |                       ❌                        | **Pronto e mergeado na `develop`** (PR #54, aba Usuários com CRUD, filtros e `ConfirmDialog`)                                               | **Pronto e mergeado na `develop`**: rotas de usuários com perfis e permissões RBAC alinhadas (PR #58)                                 | Concluído (PRs #54 e #58)                                               |
| **Inventário: laboratórios**                    | — (a grade 343:572 é referência visual)                                                                                                                     | Técnico, Coordenação                      |                       ❌                        | ✅ Criar, editar, desativar e reativar (`widgets/grade-laboratorios`)                                                                       | ✅ CRUD completo e `PATCH /:id/reativar`                                                                                              | Concluído (seção 3.9)                                                   |
| **Inventário: equipamentos**                    | — (lista aparece no painel do wizard 217:337)                                                                                                               | Técnico, Coordenação                      |                       ❌                        | ✅ CRUD no `EquipamentosModal` (tarefa #21)                                                                                                 | ✅ `/api/equipamentos` e `/api/laboratorios/:id/equipamentos`                                                                         | Concluído (seção 3.9)                                                   |
| **Configurações, mensagens, notificações**      | Só os ícones do header (98:378) e o botão info (`Frame 102` 314:118)                                                                                        | Todos                                     |                       ❌                        | ✅ **Minha conta** (`/minha-conta`, PR #74); notificações reais no sino (tarefa #19); o ícone de mensagens sai (chat removido do escopo)    | `GET /api/users/:id` e `PUT /api/users/me/password`; `/api/notificacoes`                                                              | Minha conta concluída; Concluído; mensagens removidas do escopo (25/11) |
| Visão de calendário das minhas reservas         | Toggle de ícones sob "Meus Laboratórios" (98:378, 263:235); ícones no DS (332:392, 332:393)                                                                 | Docente                                   |                ❌ (só o toggle)                 | —                                                                                                                                           | —                                                                                                                                     | Concluído como aba **Calendário** (PR #84)                              |
| Seção Metas do Docente, barra do semestre       | 98:378 (seção "Metas"), `Group 13` 157:165                                                                                                                  | —                                         |                       ✅                        | —                                                                                                                                           | —                                                                                                                                     | **Fora**: Metas removidas do escopo (25/11/2026)                        |
| **Gestão de unidades e instituições**           | —                                                                                                                                                           | Admin (Coordenação só na própria unidade) |                       ❌                        | ✅ `GestaoUnidades` (tarefa #26)                                                                                                            | ✅ `/api/instituicoes`, `/api/unidades` e `/api/unidades/:id/vinculos` (PR #105)                                                      | Concluído (PR #105)                                                     |
| **Tutoriais guiados**                           | —                                                                                                                                                           | Todos                                     |                       ❌                        | ✅ `features/tutorial-guiado` com `react-joyride` (tarefa #28)                                                                              | —                                                                                                                                     | Concluído (PR #106)                                                     |
| **Importação de turmas por CSV** (T4)           | —                                                                                                                                                           | Coordenação, Admin                        |                       ❌                        | ✅ `ImportarTurmasModal` com prévia (tarefa #18)                                                                                            | ✅ `POST /api/turmas/import` (PR #107)                                                                                                | Concluído (PR #107)                                                     |
| **Trilha de auditoria** (sub-aba Gestão)        | —                                                                                                                                                           | Coordenação (próprias unidades), Admin    |                       ❌                        | ✅ `widgets/trilha-auditoria` (`TrilhaAuditoria`, tarefa #37) com filtros, paginação, fuso da unidade e estados de tela                     | ✅ `GET /api/auditoria` com filtros, paginação e ocultação de `ADMIN`                                                                 | Concluído (tarefa #37)                                                  |
| **Editar os próprios dados** (Minha conta)      | —                                                                                                                                                           | Todos                                     |                       ❌                        | ✅ Modo de edição em `MeusDados` (`PUT /api/users/me`), com atualização imediata da sessão/header e testes                                  | ✅ `PUT /api/users/me` (PR #107)                                                                                                      | Concluído (tarefa #36)                                                  |
| `Intro Site`                                    | 332:121                                                                                                                                                     | —                                         |      ❌ (só uma elipse amarela desfocada)       | —                                                                                                                                           | —                                                                                                                                     | Rascunho vazio, nada a planejar                                         |
| Painel do Docente                               | `Pag_Principal` 98:378, 263:863, 300:1583, 263:1499                                                                                                         | Docente                                   |                       ✅                        | ✅ Pronto (PR #41, ajustes no PR #46)                                                                                                    | `GET /api/reservations/mine` na `develop`                                                                                             | Concluído (blocos B e C; aula e feedback no PR #78)                     |
| **Wizard Agendar Lab** (4 passos + confirmação) | 195:212, 201:723, 201:923, 217:337, 235:160, 314:588, 306:1835, 457:1578, `Frame 88` 455:226, peças 339:442, 339:553, 201:554, 314:118                      | Docente                                   |  🟡 sem PAP, sem confirmação, sem multi-datas   | ✅ Implementado (W1–W9, PR #59) e ligado ao backend real                                                                                 | `POST /api/reservations` na `develop` (PR #14); `GET /api/areas` e `/api/laboratorios` (PR #10); erros tratados centralmente (PR #56) | Concluído (seção 3.2)                                                   |
| **Começar / Finalizar aula**                    | 263:235 (Começar), 263:1175 (Finalizar), 263:1499 (Começar em verde)                                                                                        | Docente                                   |                       ✅                        | ✅ Integrado com backend real e mock                                                                                                     | `POST /api/reserva-blocos/:id/inicio` e `/fim` prontos                                                                                | Concluído (seção 3.3)                                                   |
| **Modal de feedback**                           | 300:202, 300:907, chips `Frame 247` 358:190                                                                                                                 | Docente                                   |                       ✅                        | ✅ Integrado com backend real e mock                                                                                                     | `POST /api/feedbacks` pronto                                                                                                          | Concluído (seção 3.3)                                                   |
| **Ver detalhes da reserva**                     | Só o botão (`Frame 241` 358:127). Ticket compacto antigo: `Group 4–9` 166:192…166:297                                                                       | Docente (e Técnico na fila)               |                       ❌                        | ✅ `ReservaDetalhesModal`, com cancelamento e download da PAP (PRs #75 e #76)                                                            | `GET /api/reservations/:id` e `/:id/pap` prontos                                                                                      | Concluído (seção 3.4)                                                   |
| **Troca de horário**                            | Só o ícone no bloco ocupado (306:1835) e o texto da legenda (314:588)                                                                                       | Docente                                   |                       ❌                        | Não existe                                                                                                                               | ✅ `POST/GET /api/trocas` e `PATCH /api/trocas/:id` (tabela `solicitacoes_troca`)                                                     | Concluído (tarefas #7 e #8, seção 3.5)                                  |
| **Painel ao vivo**                              | `Pag_Tecnicos` 343:572, card `Frame 237` 358:375, ponto `Frame 238` 343:729, alertas `Frame 249` 358:316, toggle `Frame 267` 358:740, hover `Frame 2` 5:187 | Técnico, Coordenação                      | 🟡 sem estado de manutenção e sem "Visão Geral" | ✅ `widgets/painel-ao-vivo`, ligado a `GET /api/laboratorios/status-ao-vivo`                                                             | ✅ Pronto (PR #71)                                                                                                                    | Concluído (seção 3.6)                                                   |
| **Dashboard do laboratório**                    | `Pag_Tecnicos` 358:763, filtro `Frame 268` 444:410                                                                                                          | Técnico, Coordenação                      |                       🧱                        | ✅ `widgets/dashboard-laboratorio`                                                                                                       | ✅ `GET /api/laboratorios/:id/dashboard` (PR #71)                                                                                     | Concluído (seção 3.6)                                                   |
| **Fila de aprovação**                           | —                                                                                                                                                           | Técnico, Coordenação                      |                       ❌                        | ✅ `widgets/fila-aprovacoes` (PRs #75 e #76)                                                                                             | `GET /api/reservations?status=` e `PATCH /:id/approve` / `/reject` prontos; o Técnico só recebe a área dele                           | Concluído (seção 3.7)                                                   |
| **Relatórios**                                  | —                                                                                                                                                           | Coordenação                               |                       ❌                        | ✅ `widgets/relatorios-ocupacao`, ligado ao backend                                                                                      | ✅ `GET /api/relatorios/ocupacao`, `/metricas` e `/exportar` (PR #71)                                                                 | Concluído (seção 3.8)                                                   |
| **Gestão de usuários**                          | —                                                                                                                                                           | Coordenação (Técnico só lista)            |                       ❌                        | **Pronto e mergeado na `develop`** (PR #54, aba Usuários com CRUD, filtros e `ConfirmDialog`)                                            | **Pronto e mergeado na `develop`**: rotas de usuários com perfis e permissões RBAC alinhadas (PR #58)                                 | Concluído (PRs #54 e #58)                                               |
| **Inventário: laboratórios**                    | — (a grade 343:572 é referência visual)                                                                                                                     | Técnico, Coordenação                      |                       ❌                        | ✅ Criar, editar, desativar e reativar (`widgets/grade-laboratorios`)                                                                    | ✅ CRUD completo e `PATCH /:id/reativar`                                                                                              | Concluído (seção 3.9)                                                   |
| **Inventário: equipamentos**                    | — (lista aparece no painel do wizard 217:337)                                                                                                               | Técnico, Coordenação                      |                       ❌                        | ✅ CRUD no `EquipamentosModal` (tarefa #21)                                                                                              | ✅ `/api/equipamentos` e `/api/laboratorios/:id/equipamentos`                                                                         | Concluído (seção 3.9)                                                   |
| **Configurações, mensagens, notificações**      | Só os ícones do header (98:378) e o botão info (`Frame 102` 314:118)                                                                                        | Todos                                     |                       ❌                        | ✅ **Minha conta** (`/minha-conta`, PR #74); notificações reais no sino (tarefa #19); o ícone de mensagens sai (chat removido do escopo) | `GET /api/users/:id` e `PUT /api/users/me/password`; `/api/notificacoes`                                                              | Minha conta concluída; Concluído; mensagens removidas do escopo (25/11) |
| Visão de calendário das minhas reservas         | Toggle de ícones sob "Meus Laboratórios" (98:378, 263:235); ícones no DS (332:392, 332:393)                                                                 | Docente                                   |                ❌ (só o toggle)                 | —                                                                                                                                        | —                                                                                                                                     | Concluído como aba **Calendário** (PR #84)                              |
| Seção Metas do Docente, barra do semestre       | 98:378 (seção "Metas"), `Group 13` 157:165                                                                                                                  | —                                         |                       ✅                        | —                                                                                                                                        | —                                                                                                                                     | **Fora**: Metas removidas do escopo (25/11/2026)                        |
| **Gestão de unidades e instituições**           | —                                                                                                                                                           | Admin (Coordenação só na própria unidade) |                       ❌                        | ✅ `GestaoUnidades` (tarefa #26)                                                                                                         | ✅ `/api/instituicoes`, `/api/unidades` e `/api/unidades/:id/vinculos` (PR #105)                                                      | Concluído (PR #105)                                                     |
| **Tutoriais guiados**                           | —                                                                                                                                                           | Todos                                     |                       ❌                        | ✅ `features/tutorial-guiado` com `react-joyride` (tarefa #28)                                                                           | —                                                                                                                                     | Concluído (PR #106)                                                     |
| **Importação de turmas por CSV** (T4)           | —                                                                                                                                                           | Coordenação, Admin                        |                       ❌                        | ✅ `ImportarTurmasModal` com prévia (tarefa #18)                                                                                         | ✅ `POST /api/turmas/import` (PR #107)                                                                                                | Concluído (PR #107)                                                     |
| **Histórico de atividades** (sub-aba Gestão)    | —                                                                                                                                                           | Coordenação (próprias unidades), Admin    |                       ❌                        | ✅ `widgets/trilha-auditoria` (`TrilhaAuditoria`, tarefas #37 e #40): `DataTable`, filtros (período, ação, entidade, resultado, autor), exportação CSV, fuso da unidade, visão por usuário agrupada por dia e estados de tela | ✅ `GET /api/auditoria` e `GET /api/auditoria/export` (CSV) com filtros, paginação, fuso da unidade e ocultação de `ADMIN` | Concluído (tarefas #37 e #40)                                           |
| **Editar os próprios dados** (Minha conta)      | —                                                                                                                                                           | Todos                                     |                       ❌                        | ✅ Modo de edição em `MeusDados` (`PUT /api/users/me`), com atualização imediata da sessão/header e testes                                                               | ✅ `PUT /api/users/me` (PR #107)                                                                                                      | Concluído (tarefa #36)                                                  |
| `Intro Site`                                    | 332:121                                                                                                                                                     | —                                         |      ❌ (só uma elipse amarela desfocada)       | —                                                                                                                                        | —                                                                                                                                     | Rascunho vazio, nada a planejar                                         |

---

## 2. Componentes compartilhados (`shared/ui`)

**Já existe em `frontend/src/shared/ui`**: `Button` com variantes (U1), `Icon` + `IconButton` (U2), `Modal` (U3), `ConfirmDialog` (U4), `Stepper` (U5), `SegmentedControl` (U6), `Badge` (U7), `Toast` + `useToast` (U8), `State` com `EmptyState`/`ErrorState`/`LoadingState` (U9), `TextArea` (U10), `SearchField` (U11), `Calendar` (U12), `TimeRangePicker` (U13), `DataTable` (U14), `Menu`/`Popover` (U15), `Switch` (U16), `FileUpload` (U17), `LoadingScreen` (L1–L4), `Card`, `Carousel`, `Field` (`TextField`, `SelectField`), `SectionHeader`, `Logo`, `Footer` e `AccessibilityWidget`.

**Falta:** nenhum componente base da lista U1–U17.

**O que o Figma mostra:** a página **Componentes** (1:3) tem só as 4 cores e um retângulo "Botão"; não há componentes reutilizáveis lá. O conteúdo de verdade do design system está no frame **`A4 - 1` (332:139)** da página Design System: botões em 3 estilos (preenchido, contorno, texto) × 4 estados (padrão, desabilitado, hover, pressionado), com e sem ícone, botões-ícone quadrados, switch on/off, select e input. **O arquivo não tem variáveis** (`get_variable_defs` volta vazio): as cores precisam ser lidas camada por camada.

Cada componente abaixo deve ser criado **uma vez**, pela subtask indicada. Quem chegar antes cria; quem chegar depois importa.

| #   | Componente                                                                                                                                                                                                | Onde aparece primeiro            | Também usado em                            | Figma                                       | Tam. | Depende de |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------ | ------------------------------------------- | :--: | :--------: |
| U1  | **`Button` com variantes**: `variant="primary"｜"outline"｜"ghost"｜"danger"`, `size`, ícone à esquerda, estado de carregamento. Mantém a API atual (`<Button>` sem props continua igual)                 | W1 (Próximo / Voltar / Cancelar) | Todas                                      | 332:139 (Frames 9–18)                       |  P   |     —      |
| U2  | **`IconButton`** redondo/quadrado com `aria-label` obrigatório + **ícones SVG inline** em `shared/ui/Icon` (info, chat, sino, perfil, mais, busca, setas, copiar, trocar, relógio, fechar, alerta, chave) | B3 (ícones do header)            | C2, W3, X1, P1                             | 332:330, 332:357, 314:118                   |  M   |     —      |
| U3  | **`Modal`**: portal, foco preso, `Esc` fecha, foco volta ao gatilho, `aria-modal`, rolagem do fundo travada; slot opcional de **painel lateral** (o wizard tem card de detalhes ao lado)                  | W1                               | K2, V1, X1, Q2, R3, I2                     | 201:723, 300:202                            |  M   |     —      |
| U4  | **`ConfirmDialog`** (sobre o `Modal`): título, texto, confirmar/cancelar, variante perigosa                                                                                                               | Q2 (rejeitar)                    | I2 (excluir), R3 (desativar)               | ❌                                          |  P   |     U3     |
| U5  | **`Stepper`** de barras: N passos, passo atual, preenchimento em degradê azul→amarelo                                                                                                                     | W1                               | —                                          | `Frame 95` 201:554                          |  P   |     —      |
| U6  | **`SegmentedControl`** (opções exclusivas em pílula, `role="radiogroup"`)                                                                                                                                 | P1 (Saúde/Tecnologia)            | P4 (Dia/Semana/Mês), W2 (tipo), R1         | `Frame 267` 358:740, `Frame 268` 444:410    |  P   |     —      |
| U7  | **`Badge`**: tons `success`, `warning`, `danger`, `info`, `neutral`; com ou sem ícone; versão só-ícone que expande no hover                                                                               | C1 (status da reserva)           | P1 (Em aula / Livre / alertas), Q1, I1, R2 | `Frame 249` 358:316, `Frame 237` 358:375    |  P   |     —      |
| U8  | **`Toast`** + `useToast()` (provider em `app/`): mensagens curtas que somem sozinhas, `aria-live="polite"`                                                                                                | C1 (código copiado)              | K2, W6, Q2, I2                             | 300:907 (faixa verde "Feedback Concluído!") |  M   |     —      |
| U9  | **`EmptyState`**, **`ErrorState`** (com "tentar de novo") e **`Skeleton`**                                                                                                                                | C5                               | P1, Q1, R1, R2, I1, H2                     | ❌                                          |  P   |     —      |
| U10 | **`TextArea`** no padrão do `Field` (label, erro, contador opcional)                                                                                                                                      | K2 (comentário)                  | Q2 (justificativa), I2 (descrição), X1     | 300:202                                     |  P   |     —      |
| U11 | **`SearchField` expansível**: botão de lupa que vira campo                                                                                                                                                | C4                               | Q1, R2, I1                                 | `Frame 241` 358:127                         |  P   |     —      |
| U12 | **`Calendar`** mensal genérico: grade de semanas, navegação por mês, teclado (setas), `renderDay` para conteúdo extra no dia                                                                              | W3                               | V1? (pergunta 3.11)                        | 235:160                                     |  M   |     —      |
| U13 | **`TimeRangePicker`**: chip `00:00 → 00:00` que abre seletor de rodas (hora : minuto) para início e fim, "Concluir"                                                                                       | W4                               | —                                          | `Frame 225` 339:442                         |  M   |     —      |
| U14 | **`DataTable`** simples: colunas, ordenação, linha clicável, paginação no cliente                                                                                                                         | Q1                               | R2, I1, I3                                 | ❌                                          |  M   |     U9     |
| U15 | **`Menu` / `Popover`** (dropdown ancorado, fecha ao clicar fora e com `Esc`)                                                                                                                              | B3                               | H2, H3                                     | ❌                                          |  P   |     —      |
| U16 | **`Switch`** (liga/desliga)                                                                                                                                                                               | H1 (preferências)                | I2 (`ativo`)                               | 332:387, 336:394                            |  P   |     —      |
| U17 | **`FileUpload`**: área de soltar + botão, tipos e tamanho máximo por prop, prévia (miniatura de imagem ou ícone de PDF), "Ver" e "Remover", erros acessíveis                                              | W4 (PAP)                         | T4 (CSV), Q2 (ver a PAP)                   | ❌                                          |  M   |     U1     |

**Fora de `shared/ui`** (componentes de negócio, ficam em `entities`):

- `ReservaCard` (C1, em `entities/reserva`): recebe as variantes `proxima`, `historico` e o slot de ação (Começar/Finalizar, K1).
- `TurnoDots` (W3, em `entities/reserva` ou no próprio feature do wizard): as 3 esferas de disponibilidade por dia.
- `LabStatusCard` (P1, em `entities/laboratorio`): o card do painel ao vivo.

---

## 3. Telas

### 3.1 Loading (`L`)

**Objetivo:** tela cheia com o símbolo do logo animado, para os momentos em que o app está carregando (ver pergunta Q-L1).

**Figma:** `Pag_Loading` (98:358): fundo em degradê, símbolo de esferas grande e centralizado, bolhas decorativas (98:361, 98:362, 98:363). **Não tem keyframes** nem protótipo animado. As faixas cinza do topo e do rodapé (98:374, 98:375) são moldura da apresentação; ignorar. A camada `image 1` (98:359) tem opacidade 0.

**Opções de animação** (sem decisão de produto; a escolha é da pergunta Q-L2):

| Nível | O que é                                                                                                     |  Esforço  | Observação                                                            |
| ----- | ----------------------------------------------------------------------------------------------------------- | :-------: | --------------------------------------------------------------------- |
| 1     | Símbolo inteiro pulsando (escala/opacidade) ou girando devagar                                              |   ~2 h    | Mais simples, menos "alma"                                            |
| 2     | **Cada esfera com movimento próprio só com CSS** (órbita curta, atraso escalonado, `transform` + `opacity`) | 0,5–1 dia | **Recomendado no plano.** `Logo.jsx` já tem os 7 `<circle>` separados |
| 3     | Logo "viajando" da Intro para o Loading (transição compartilhada entre telas)                               | 1–2 dias  | Precisa de biblioteca de animação, que hoje não está no projeto       |

Em todos: respeitar `prefers-reduced-motion` (mostrar o símbolo parado com texto "Carregando…"), `role="status"` e texto acessível.

**Decisões padrão adotadas na tarefa #22** _(validação final da PO pendente em Q-L1 e Q-L2; facilmente ajustável via `DEFAULT_LOADING_DELAY_MS` e variáveis CSS `--loading-duration` / `--loading-orbit-*`)_:

- **Q-L1 (quando aparece e atraso mínimo):** aparece como `fallback` do `Suspense` no carregamento lazy das páginas (a sessão é lida de forma síncrona do armazenamento local, então não há espera ao abrir o app), com atraso mínimo de **300 ms** (`useDelayedVisibility`) para evitar piscar em transições rápidas.
  - **Ajuste pós-#22:** só como fallback, a tela quase nunca aparecia (os arquivos das páginas carregam em menos de 300 ms) e, quando aparecia, sumia num piscar, porque não havia tempo mínimo na tela. Agora o `BootSplash` (`app/BootSplash`) mostra a logo animada ao abrir o sistema por **1,5 s** (`DEFAULT_BOOT_SPLASH_MS`) e some com fade de 400 ms, enquanto as rotas carregam por baixo. O fallback do `Suspense` continua igual para as páginas lazy que demorarem.
- **Q-L2 (nível de animação):** **nível 2** — as 7 esferas do símbolo são animadas individualmente só em CSS (`transform` e `opacity`), com órbita curta e atraso escalonado, sem biblioteca de animação. Com `prefers-reduced-motion`, exibe o símbolo parado e o texto `"Carregando…"` visível.

**Dados mockados:** nenhum. **Endpoint:** nenhum.

**Imagens:** `logo-simbolo.svg` (geometria das 7 esferas reproduzida em `<circle>` inline), `bolhas-esquerda.svg`, `bolhas-direita.svg` (em `frontend/src/shared/assets/brand/`).

| #   | Subtask                                    | Entrega                                                                                                      | Tam. |          Depende de           |
| --- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | :--: | :---------------------------: |
| L1  | ✅ `LoadingScreen` estático em `shared/ui` | Fundo, bolhas e símbolo nas posições do 98:358, responsivo, `role="status"` e `aria-live="polite"`           |  P   | imagens da Intro na `develop` |
| L2  | ✅ Animação das esferas (nível 2 em CSS)   | Keyframes CSS por esfera (`transform`/`opacity`) + modo `prefers-reduced-motion` com texto visível           | P–M  |           L1, Q-L2            |
| L3  | ✅ Ligar o Loading ao app                  | `React.lazy` + `Suspense` nas páginas, `RouteErrorBoundary` e atraso mínimo de 300 ms                        |  P   |           L1, Q-L1            |
| L4  | ✅ Testes                                  | `LoadingScreen.test.jsx` e `App.test.jsx`: `role="status"`, `prefers-reduced-motion`, timer de 300 ms e lazy |  P   |              L2               |

---

### 3.2 Wizard "Agendar Lab" (`W`)

> **Pedidos do cliente (25/11/2026), já entregues** (veja o [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md)): **#27** indicadores de turno removidos do calendário do Wizard (continuam na aba Calendário); **#29** switch "Digitar manualmente" no passo da turma, além da seleção; **#30** PAP **opcional** em todas as áreas (PR #101): onde esta seção diz "obrigatório em Saúde", vale o novo pedido; **#31** término dos blocos de 50 min corrigido (PR #107).

**Objetivo:** o Docente pede um laboratório em passos, num modal aberto pelo card "+ Agendar Lab" (C3). O pedido nasce **PENDENTE** e vai para a fila de aprovação (3.7).

> **Status (11/11/2026):** o Wizard está implementado (W1–W9, PR #59), com o limite de blocos de 50 min em Saúde validado no backend (PR #64). O contrato real das rotas está no Swagger (`/api-docs`).

> **Decisões da PO (09/11/2026)** — valem mais que o Figma e que o restante desta seção onde houver conflito.
>
> 1. **PAP é um arquivo, não um código.** Cada Docente monta a sua PAP; o sistema não tem acesso a um catálogo delas. O Docente **anexa o arquivo** (imagem ou PDF) e o Técnico **visualiza** na fila de aprovação e no detalhe da reserva. O campo só aparece **depois que o Docente escolhe um laboratório de Saúde**, e aí é obrigatório (Q-W1). _Substituído pela tarefa #30: o anexo é opcional em todas as áreas._
> 2. **Turmas vêm de um cadastro.** Haverá uma tela de cadastro manual de turmas (seção 3.12), alimentada com as turmas da instituição. O passo 1 do Wizard lista as turmas cadastradas (Q-W2).
> 3. **Um laboratório e uma data por pedido** no MVP. Mais de uma data depende da regra do backend e fica para depois (Q-W3).
> 4. **Tela de revisão** antes de enviar, mais a tela de sucesso, sem Figma: especificadas abaixo, em "Passo 4 — Revisão e envio" (Q-W4).
> 5. **"Quase ocupado"** (esfera amarela) = mais de 50% das horas do turno reservadas (Q-W5). _Os indicadores saíram do Wizard na tarefa #27 (o cliente não aprovou); a regra continua valendo na aba Calendário._
> 6. **TI tem os mesmos limites de antecedência que Saúde:** mínimo de 72 h e máximo de 15 dias para qualquer laboratório (Q-W9). A duração de bloco de 50 min continua só em Saúde.
> 7. **Turma acima da lotação:** o sistema divide em grupos e **o Docente escolhe o horário de cada grupo** no mesmo dia (Q-W10).
> 8. **Fotos dos laboratórios:** a ideia é fotografar os laboratórios. Se não der até o MVP, usar um **ícone genérico por área** (um para Saúde, um para TI) (Q-W8).
>
> **Decisões do líder do front (10/11/2026)** — alinhamento do Wizard com o backend.
>
> 9. **Horário dos grupos:** o sistema **sugere** os grupos em sequência (grupo 2 começa 5 min depois do fim do grupo 1, com a mesma duração), e o Docente **pode mudar** o horário de cada grupo. Sem mudança, o pedido segue a sequência sugerida.
> 10. **PAP:** arquivo opcional desde a tarefa #30 (JPG/PNG/PDF até 5 MB quando houver) **mais um campo opcional** "Código ou título da PAP", que ajuda o Técnico a identificar a prática.
> 11. **Disponibilidade:** pedidos **pendentes** de outros docentes **contam como ocupados**. Na timeline, eles aparecem como "Em análise".
> 12. **Turno no passo de horário:** abre no turno cadastrado da turma, mas o Docente pode trocar (aula extra, reposição).
> 13. **Calendário:** o destaque rosa do Figma marca os **dias da semana em que a turma tem aula** (`dias_semana`) (Q-W6).
> 14. **Timeline:** contínua de 07:30 a 22:00, dividida por turno, com rolagem e buffer de 5 min hachurado. É só leitura: o horário é escolhido no seletor (Q-W7).
> 15. **Código do agendamento:** gerado pelo backend, curto e legível (ex.: `SAU-2026-00042`, `TI-2026-00043`). Até existir, o front mostra `#id` (Q-G3).
> 16. **Aprovação:** vale para o **pedido inteiro**, com todos os grupos (Q-Q2).
> 17. **Cancelamento pelo Docente:** pendente a qualquer momento; aprovado até **24 h antes** do início (Q-V2).
> 18. **Backend:** o PR #14 (`/api/reservations`) é a base. O PR #44 remove o criar/decidir duplicado e leva as leituras (`/mine`, `/pendentes`, status ao vivo, relatórios) para o módulo do #14.

> **Ordem final dos passos:** 1. Turma → 2. Laboratório (+ PAP se Saúde) → 3. Data e horário(s) → 4. Revisão → Sucesso. O stepper fica com **4 barras** (Turma, Laboratório, Data e hora, Revisão).

**Frames do Figma**

| Passo                    | Frames                                                            | O que tem                                                                                                                                                                                                                                                                 |
| ------------------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Escolha a turma       | 195:212 (sem painel), 201:723 (com painel)                        | Switch **"Digitar manualmente"** no topo: no modo pré-cadastrado, selects **Curso, Matéria, Período, Turma**; no modo manual, campos **Turma, Curso, Disciplina, Qtd. de alunos** (sem `turma_id`). Botões **Próximo** e **Cancelar**. Painel lateral "Detalhes da turma" |
| 2. Escolha o laboratório | 201:923 (sem painel), 217:337 (com painel)                        | **Tipo** (campo com lupa, não select) e **Laboratório** (select). Botões **Próximo** e **Voltar**. Painel lateral com **foto**, nome, subtítulo, descrição, Local (Sala, Andar), Capacidade e **Equipamentos**                                                            |
| 3a. Data                 | 235:160, 314:588 (com legenda)                                    | Calendário mensal com setas **para cima/baixo**, marcação de "Dia de aula regular" (com legenda simples) e bloqueio por antecedência; sem os pontos de turno nem a legenda Livre/Quase ocupado/Ocupado (removidos na #27)                                                 |
| 3b. Hora                 | 306:1835, 457:1578 (iguais), `Frame 88` 455:226 (timeline rolada) | Título "1 de outubro de 2026" (dia e mês clicáveis, `Frame 235` 339:553), faixa da semana com setas, chip `00:00 → 00:00` (`Frame 225` 339:442) e **timeline do dia** com "Horário Livre" e blocos ocupados (professor, disciplina, horário, botão ↻ de troca)            |
| Confirmação              | ❌                                                                | Não existe no Figma. Especificada abaixo ("Passo 4 — Revisão e envio")                                                                                                                                                                                                    |

Peças: stepper `Frame 95` (201:554), botão info `Frame 102` (314:118).

**Achados que não estavam no plano**

- O stepper tem **3 barras**, mas o fluxo tem **4 telas** (turma, laboratório, data, hora): Data e Hora dividem a 3ª barra.
- No passo 1 o botão secundário é **Cancelar**; nos passos 2 e 3 é **Voltar**.
- O "Tipo" do passo 2 é um **campo com lupa** (busca), não um select.
- Os frames do wizard usam o título **"Seus Laboratórios"** e um header só com o logo (sem abas nem ícones). No painel é "Meus Laboratórios". Seguir o painel (B1).
- No calendário, os números das **terças-feiras** aparecem em rosa (29, 6, 13, 20, 27, 3): **decidido:** passa a marcar os dias de aula da turma (Q-W6, decisão 13).
- Na timeline (306:1835), o bloco "Prof. Diego 13:00 – 15:40" está desenhado na altura de 15:00–16:00, e o "Horário Livre 15:40 – 16:20" na de 14:00. É um erro do desenho; a timeline segue a decisão 14 (Q-W7).
- O calendário não mostra dia **selecionado**, dia **bloqueado** (menos de 72 h ou além de 15 dias) nem dia passado.

**Regras de negócio** (README + `areas` no `schema.sql`; ler os valores de `getAreas()`, nunca fixar no código)

| Regra                                                 | Saúde                                                        | TI                                                        | Onde aplicar no front                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Antecedência mínima (`antecedencia_min_horas`)        | 72 h                                                         | 72 h                                                      | Dias com início a menos de 72 h ficam desabilitados no calendário; horários do dia de hoje+3 antes do limite também                                                                                                                                                                              |
| Antecedência máxima (`antecedencia_max_dias`)         | 15 dias                                                      | 15 dias (decisão da PO; o seed do banco ainda diz `NULL`) | Dias além do limite desabilitados; navegação de mês não passa do limite                                                                                                                                                                                                                          |
| Duração do bloco (`duracao_bloco_min`)                | 50 min                                                       | livre (`NULL`)                                            | Em Saúde, o seletor de horário anda em blocos de 50 min contados a partir do início de cada turno. Os blocos de um mesmo grupo ficam **colados**, sem intervalo (ex.: 18:30–19:20 = 1 bloco; 18:30–20:10 = 2 blocos)                                                                             |
| Buffer (`buffer_min`)                                 | 5 min                                                        | 5 min                                                     | 5 min livres entre o fim de uma reserva **de outra turma** e o início da sua, e também **entre os grupos da mesma turma** (decisão da PO, 09/11/2026: troca de alunos e arrumação da bancada). Ex.: grupo 1 de 18:30 a 20:10, grupo 2 a partir das 20:15. A timeline marca o buffer como ocupado |
| Lotação e fracionamento (`lotacao_padrao`)            | 35                                                           | sem regra                                                 | Se `qtd_alunos > 35`, a turma vira `ceil(qtd/35)` **grupos**; cada grupo é um `reserva_blocos` com `grupo = 1, 2…` e seu `qtd_alunos`. **O Docente escolhe o horário de cada grupo** no passo 3 (todos na mesma data). O front mostra o aviso e quantos grupos serão pedidos                     |
| Capacidade do laboratório (`laboratorios.capacidade`) | —                                                            | —                                                         | O Docente não tem como garantir quantos alunos vão à aula (Q-W11), então **não há campo de quantidade no pedido**. O passo 2 e a revisão mostram "Este laboratório comporta até X pessoas" como orientação. Se a turma cadastrada for maior que a capacidade, aparece um aviso que não bloqueia  |
| Trava de bloqueio em massa (`max_datas_por_reserva`)  | 10                                                           | 10                                                        | No MVP o front pede **1 data por pedido** (decisão da PO). A trava de 10 continua valendo no backend para quando houver várias datas                                                                                                                                                             |
| Campos obrigatórios                                   | turma, laboratório, data e horário (PAP opcional)            | turma, laboratório, data e horário                        | O campo de PAP aparece no passo 2, **só depois de escolher um laboratório de Saúde**, como anexo **opcional**. Se o Docente trocar para um laboratório de TI, o arquivo é descartado (com aviso)                                                                                                 |
| Turnos                                                | Manhã 7:30–12:40 · Tarde 13:00–17:20 · Noite 18:30–22:00     | idem                                                      | Esferas do calendário e divisão da timeline                                                                                                                                                                                                                                                      |
| Cor da esfera                                         | verde = livre · amarelo = quase ocupado · vermelho = ocupado | idem                                                      | Amarelo = mais de 50% das horas do turno reservadas; vermelho = turno sem nenhum horário livre que caiba um bloco                                                                                                                                                                                |

**Dados mockados** (novos arquivos em `entities/*/api`; nomes de campo do `schema.sql`, extras marcados com ⚠️)

```js
// entities/area/api/areaApi.js           GET /api/areas  (na `develop` (PR #10))
getAreas() → [{ id, codigo: 'SAUDE'|'TI', nome, antecedencia_min_horas, antecedencia_max_dias,
                lotacao_padrao, duracao_bloco_min, buffer_min, max_datas_por_reserva }]

// entities/turma/api/turmaApi.js         ⚠️ tabela `turmas` ainda não existe (cadastro na seção 3.12)
getMinhasTurmas() → [{ id, curso, disciplina, periodo, codigo, qtd_alunos,
                       lider, turno, modalidade, horario_inicio, horario_fim, dias_semana }]

// entities/laboratorio/api/laboratorioApi.js
getLaboratorios({ area_codigo })        GET /api/laboratorios?area=  (filtro ⚠️ não existe hoje)
getLaboratorio(id) → { id, area_id, area_codigo, nome, localizacao, capacidade, descricao, ativo,
                       foto_url ⚠️, equipamentos: [{ id, nome, quantidade, estado }] }
                                         GET /api/laboratorios/:id  (equipamentos ⚠️ não vêm hoje)

// entities/reserva/api/reservaApi.js
getDisponibilidadeMes(laboratorioId, 'AAAA-MM')
  → [{ data, turnos: { MANHA, TARDE, NOITE } }]   // 'LIVRE' | 'QUASE_OCUPADO' | 'OCUPADO'
                                         GET /api/laboratorios/:id/disponibilidade?mes=
getDisponibilidadeDia(laboratorioId, 'AAAA-MM-DD')
  → [{ id, reserva_id, data, hora_inicio, hora_fim, grupo, docente_id, docente_nome, disciplina }]
                                         GET /api/laboratorios/:id/disponibilidade?data=
criarReserva({ laboratorio_id, turma_id ⚠️, qtd_alunos, observacao,
               papArquivo: File | null,       // ⚠️ upload: contrato a combinar com o backend
               blocos: [{ data, hora_inicio, hora_fim, grupo, qtd_alunos }] })   // 1 data; 1 bloco por grupo
  → { id, codigo ⚠️, status: 'PENDENTE' }   POST /api/reservas (multipart/form-data ⚠️)
```

O mock de `criarReserva` deve validar as mesmas regras (72 h, 15 dias, conflito + buffer, 1 data, PAP obrigatório em Saúde) e devolver `mockError(mensagem, 400)` (ou `409` para conflito, como o backend do PR #14), para a tela já tratar os erros que o backend vai mandar. A tela só conhece `criarReserva`: se o backend preferir subir a PAP numa rota separada, a troca fica dentro da função.

**Imagens:** foto de cada laboratório quando houver (no Figma só há a do LAB 01 em 217:337); **até lá, um ícone genérico por área** no painel do laboratório; ilustrações dos cards por área (`Frame 68` 166:461 e `Frame 69` 166:456, a de Tecnologia é o desenho de USB); esferas da legenda podem ser CSS.

**PAP (anexo)**

- Usa o `FileUpload` (U17): área de soltar arquivo + botão "Escolher arquivo". Aceita JPG, PNG e PDF de até 5 MB (decisão da PO, Q-W12).
- Depois de anexar: miniatura (imagem) ou ícone de PDF, com o nome e o tamanho do arquivo, e os botões "Ver" e "Remover".
- Erros no próprio campo: tipo não aceito, arquivo grande demais, falha no envio.
- O Técnico vê o arquivo na fila de aprovação (Q2) e no detalhe da reserva (V1), com opção de abrir em tamanho grande ou baixar.

**Passo 4 — Revisão e envio** (sem Figma; seguir o visual do Modal e dos cards)

- Título "Revise seu pedido". Um cartão por bloco, cada um com o botão "Editar" (Button ghost sm), que volta ao passo correspondente sem perder o resto do rascunho:
  - **Turma:** curso, disciplina, período, código da turma, turno e quantidade de alunos cadastrada (só como referência).
  - **Laboratório:** nome, chip da área, local, "Comporta até X pessoas" e, em Saúde, a PAP anexada (miniatura + "Ver").
  - **Data e horário:** data por extenso ("terça-feira, 17 de novembro de 2026") e a lista de grupos com horário e alunos ("Grupo 1 · 35 alunos · 13:00–14:40"); em Saúde, a quantidade de blocos de 50 min.
- Campo **Observação** opcional (`TextArea`, até 500 caracteres, com contador).
- Avisos acima do rodapé: fracionamento ("Sua turma de 70 alunos foi dividida em 2 grupos") e "O pedido fica **Pendente** até um técnico aprovar".
- Antes de liberar o envio, roda de novo o `validarReserva`. Se algo ficou inválido (ex.: a data passou do limite de 72 h enquanto o Docente preenchia), mostra a lista de problemas com link para o passo.
- Rodapé: **Voltar** e **Enviar pedido** (com `loading`). Erro de regra do backend (400): mensagem no topo da revisão. Conflito de horário (409): volta ao passo 3 com a mensagem.
- **Sucesso**, dentro do mesmo modal: ícone de confirmação, "Pedido enviado!", código do agendamento (se o backend gerar), chip "Pendente" e os botões "Ver meus laboratórios" (fecha o modal) e "Agendar outro" (limpa o rascunho e volta ao passo 1). O novo card "Pendente" aparece no carrossel.

**O que estas decisões pedem do backend** (para o time do backend; o front segue com mocks enquanto isso)

- ✅ `areas`: seed de TI com `antecedencia_max_dias = 15`.
- ✅ `paps`: guardar o **arquivo** em vez de `codigo` (caminho/URL, nome original, tipo, tamanho e data de envio); upload multipart com limite de tipo e de tamanho; rota autenticada para o Técnico e a Coordenação visualizarem.
- ✅ `turmas`: tabela com `docente_id` (**um docente por turma**), CRUD `/api/turmas` só para a Coordenação e `GET /api/turmas/minhas` para o Docente. **Falta** `reservas.turma_id`: hoje o front envia os dados da turma escolhida.
- ✅ `reservas`: o `POST /api/reservations` aceita `horarios[]` com `grupo` explícito (em todos os horários ou em nenhum) e, em Saúde, valida blocos de 50 min colados (PR #64). Regra do MVP: **uma data** por pedido e 5 min de buffer entre os grupos.
- `usuarios`: `area_id` obrigatória para Técnico e nula para os outros perfis; a fila de aprovação do Técnico filtra pela área dele.
- `laboratorios.foto_url` quando houver as fotos.

| #   | Subtask                                                                                                                                                                                                                                             | Entrega                                                                                                                                                                                                                                     | Tam. |   Depende de   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :------------: |
| W1  | Casca do wizard: `features/agendar-lab` com `Modal` + `Stepper` (4 barras), estado do rascunho em um `useReducer`, navegação Próximo/Voltar/Cancelar, confirmação ao fechar com dados preenchidos                                                   | Modal abre pelo card "+ Agendar Lab" (C3) e troca de passo                                                                                                                                                                                  |  M   | U1, U3, U5, C3 |
| W2  | Mocks de áreas, turmas e laboratório com detalhes (`getAreas`, `getMinhasTurmas`, `getLaboratorio`) + testes                                                                                                                                        | ✅ Feito (PR `feat/reserva-regras`)                                                                                                                                                                                                         |  P   |       —        |
| W3  | Passo 1 "Escolha a turma": selects encadeados (curso → disciplina → período → turma) a partir das turmas cadastradas do Docente e painel "Detalhes da turma"; **sem campo de quantidade** (a quantidade da turma aparece só como referência, Q-W11) | Validação por passo                                                                                                                                                                                                                         |  M   |     W1, W2     |
| W4  | Passo 2 "Escolha o laboratório": busca de tipo/área, select de laboratório filtrado pela área, painel com foto (ou ícone da área), local, capacidade e equipamentos; aviso de capacidade; **anexo da PAP só em laboratório de Saúde**               | Escolher o laboratório define a área e as regras dos passos seguintes                                                                                                                                                                       |  M   |  W1, W2, U17   |
| W5  | Mock de disponibilidade (`getDisponibilidadeMes`, `getDisponibilidadeDia`) + funções puras de regra em `entities/reserva/model/regras.js` (`diaPermitido`, `gerarBlocos`, `temConflito`, `fracionar`, `validarReserva`) **com testes Jest**         | ✅ Feito (PR `feat/reserva-regras`): blocos colados por grupo e 5 min entre grupos                                                                                                                                                          |  M   |       W2       |
| W6  | Passo 3a "Data": `Calendar` (modo `single`) com `TurnoDots`, dias bloqueados (72 h / 15 dias / passado), botão ⓘ com o painel "Disponibilidade" (legenda)                                                                                           | Seleção de 1 data                                                                                                                                                                                                                           |  M   |    U12, W5     |
| W7  | Passo 3b "Hora": título com dia/mês clicáveis, faixa da semana, `TimeRangePicker` **por grupo** (quando a turma for fracionada), timeline do dia (livre, ocupado, buffer) e botão ↻ nos ocupados (abre X1)                                          | Horário de cada grupo válido conforme bloco de 50 min (Saúde) e buffer                                                                                                                                                                      |  G   |    U13, W5     |
| W8  | Passo 4 "Revisão e envio" + tela de sucesso, como especificado acima; `criarReserva()` com a PAP; novo card "Pendente" no carrossel                                                                                                                 | Pedido criado no mock                                                                                                                                                                                                                       |  M   | W3–W7, U8, U10 |
| W9  | Testes do fluxo                                                                                                                                                                                                                                     | Caminho feliz TI e Saúde (com PAP), PAP faltando, troca de Saúde para TI descartando a PAP, data a menos de 72 h e além de 15 dias (inclusive em TI), turma de 70 alunos com 2 grupos em horários diferentes, conflito, editar pela revisão |  M   |       W8       |

---

### 3.3 Começar / Finalizar aula e feedback (`K`)

> **Status (12/11/2026):** Concluído e integrado com o backend real (`feat/aula-feedback-real`). As rotas `POST /api/reserva-blocos/:id/inicio`, `POST /api/reserva-blocos/:id/fim` e `POST /api/feedbacks` estão ativas e integradas ao front tanto no modo real quanto no modo mock. A situação da aula é calculada dinamicamente na consulta e o cron foi descartado. K1–K4 concluídos.

**Objetivo:** no card de hoje, o Docente marca o início e o fim da aula; ao finalizar, pode avaliar o laboratório.

**Frames:** card com **Começar aula** (263:235 e 98:378, botão degradê azul→amarelo; 263:1499, botão verde-azulado, provável estado hover/ativo), card com **Finalizar** (263:1175, botão degradê vermelho→roxo), modal **Deixar feedback** (300:202) com 5 chips **Péssimo, Ruim, Neutro, Bom, Excelente** (estados em `Frame 247` 358:190: cada chip preenche com sua cor quando escolhido), comentário "Opcional" e **Finalizar**; confirmação com faixa verde **"Feedback Conluído!"** (300:907, com erro de digitação: "Concluído").

**Regras**

- Só aparece em reserva **APROVADA** e com data **de hoje**. Só no primeiro card de hoje? O Figma mostra o botão apenas no card das 14:30 (o das 18:30 não tem): ver Q-K1.
- Janela de tempo para "Começar" (ex.: a partir de 15 min antes) não está definida (Q-K1).
- A nota parece obrigatória e o comentário é opcional (Q-K2).
- Pode pular o feedback? (Q-K2.)

**Dados mockados**

```js
// entities/reserva/api/reservaApi.js  (estado guardado em memória no mock)
iniciarAula(reservaBlocoId) → { reserva_bloco_id, iniciado_em }     POST /api/reserva-blocos/:id/inicio  ⚠️
finalizarAula(reservaBlocoId) → { reserva_bloco_id, finalizado_em } POST /api/reserva-blocos/:id/fim     ⚠️
// entities/feedback/api/feedbackApi.js
enviarFeedback({ reserva_bloco_id, nota: 1..5, comentario }) → { id }   POST /api/feedbacks  ⚠️ (tabela feedbacks não existe)
```

Os mocks de reserva ganham `situacao_aula: 'NAO_INICIADA' | 'EM_ANDAMENTO' | 'FINALIZADA'` ⚠️.

| #   | Subtask                                                                                                | Entrega                                                                             | Tam. |   Depende de    |
| --- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- | :--: | :-------------: |
| K1  | Botão de ação no `ReservaCard`: Começar → Finalizar → (some), com regra de exibição                    | Estados do botão nas cores do Figma                                                 |  P   |     C1, U1      |
| K2  | Mocks `iniciarAula`, `finalizarAula`, `enviarFeedback` + testes                                        | Funções e estado em memória                                                         |  P   |        —        |
| K3  | Modal de feedback: chips de nota (`radiogroup`), `TextArea`, Finalizar, confirmação verde e fechamento | Feedback enviado no mock                                                            |  M   | U3, U10, U8, K2 |
| K4  | Testes                                                                                                 | Começar muda para Finalizar; Finalizar abre o modal; nota obrigatória conforme Q-K2 |  P   |     K1, K3      |

---

### 3.4 Ver detalhes da reserva (`V`)

**Objetivo:** mostrar tudo de uma reserva (próxima ou do histórico).

**Figma:** **não existe tela.** Há só o botão **"Ver Detalhes"** ao lado da busca do Histórico (`Frame 241` 358:127), e ele é **um botão da seção**, não de cada card. Existe ainda um ticket compacto antigo (`Group 4–9`, 166:192…166:297: código, laboratório, data, horário, curso e turma) que pode servir de referência. O que o botão abre é a pergunta Q-V1.

**Proposta (para validar):** clicar num card abre um **modal de detalhes**; o botão "Ver Detalhes" da seção leva para a lista completa do histórico.

**Conteúdo do detalhe:** área, laboratório e local, curso, disciplina, turma, `qtd_alunos`, PAP, código com copiar, **todas as datas/blocos** (com grupos), status com badge, decisão da aprovação (`aprovacoes.decisao`, `justificativa`, `decidido_em`, avaliador), feedback dado (se houver). Ações conforme o status: **Cancelar** pedido pendente a qualquer momento, ou aprovado até 24 h antes do início (Q-V2, 10/11/2026).

**Dados mockados**

```js
getReserva(id) → { id, codigo ⚠️, status, curso, disciplina, qtd_alunos, observacao, criado_em,
                   laboratorio: { id, nome, area_codigo, localizacao },
                   pap: { codigo, descricao } | null,
                   blocos: [{ id, data, hora_inicio, hora_fim, grupo, qtd_alunos, ativo }],
                   aprovacao: { decisao, justificativa, decidido_em, avaliador_nome } | null,
                   feedback: { nota, comentario } | null ⚠️ }       GET /api/reservas/:id
cancelarReserva(id) → { id, status: 'CANCELADA' }                     PATCH /api/reservas/:id/cancelar ⚠️
getHistoricoCompleto(docenteId, { busca, pagina })                    GET /api/reservas?docente=me&periodo=historico&busca=
```

| #   | Subtask                                                                            | Entrega                                                  | Tam. |   Depende de   |
| --- | ---------------------------------------------------------------------------------- | -------------------------------------------------------- | :--: | :------------: |
| V1  | `getReserva()` mock + testes                                                       | Uma reserva completa a partir de `buildMockReservas()`   |  P   |       —        |
| V2  | Modal `ReservaDetalhes` (widget) aberto pelo clique no card (próximas e histórico) | Todos os campos acima, badge de status, copiar código    |  M   | U3, U7, C1, V1 |
| V3  | Cancelar pedido (pendente sempre; aprovado até 24 h antes)                         | `ConfirmDialog` + atualização da lista                   |  P   |     V2, U4     |
| V4  | Página de histórico completo (se Q-V1 confirmar)                                   | Lista com busca e filtros (período, laboratório, status) |  M   |  V2, U11, U14  |

---

### 3.5 Solicitação de troca de horário (`X`)

**Objetivo:** pela timeline do wizard, o Docente pede a outro professor para trocar o horário ocupado.

**Figma:** só o ícone ↻ nos blocos ocupados (306:1835, 455:226) e o texto da legenda (314:588): _"Em um horário ocupado por um(a) professor(a), você pode enviar uma solicitação de troca para negociar com uma troca."_ Não há tela de envio, de recebimento nem de resposta.

**Regras: resolvidas em 24/11/2026 (Q-X1 a Q-X4, logo abaixo) e entregues nas tarefas #7 e #8.** Perguntas originais: o que é oferecido em troca, se o técnico precisa aprovar, prazo para responder, o que acontece com os dois pedidos se aceita, se a troca respeita 72 h.

**Dados mockados**

```js
// entities/troca/api/trocaApi.js  ⚠️ sem tabela (sugestão: solicitacoes_troca)
solicitarTroca({ reserva_bloco_alvo_id, reserva_bloco_oferecido_id | null, mensagem })
  → { id, status: 'PENDENTE' }                        POST /api/trocas ⚠️
getTrocasRecebidas() / getTrocasEnviadas()           GET  /api/trocas?tipo=recebidas|enviadas ⚠️
responderTroca(id, { aceita, mensagem })             PATCH /api/trocas/:id ⚠️
```

| #   | Subtask                                                         | Entrega                                                          | Tam. |   Depende de    |
| --- | --------------------------------------------------------------- | ---------------------------------------------------------------- | :--: | :-------------: |
| X0  | **Desenho no Figma** do envio, da lista e da resposta           | Frames novos                                                     |  —   |    Q-X1–Q-X4    |
| X1  | Modal "Solicitar troca" a partir do ↻                           | Resumo do horário alvo, escolha do que oferecer, mensagem, envio |  M   | W7, U3, U10, X0 |
| X2  | Lista de trocas enviadas/recebidas e resposta (aceitar/recusar) | Dentro de Notificações (H2) ou página própria                    |  M   |     X1, H2      |
| X3  | Mocks + testes                                                  | Funções acima                                                    |  P   |        —        |

---

### 3.6 Técnico: painel ao vivo, grade e dashboard do laboratório (`P`)

Detalha os itens **D1, D2 e D3** do plano. Quando uma subtask `P` for feita, a correspondente do bloco D é considerada feita.

#### Painel ao vivo ("câmera dos técnicos") — detalha D1

**Frames:** `Pag_Tecnicos` (343:572): abas **Laboratórios / Visão Geral / Metas** centralizadas (o título está escrito "Laboratrórios"), título **Laboratórios**, toggle **Saúde/Tecnologia** (`Frame 267` 358:740) e grade com os **20 laboratórios de Saúde** em cards brancos. Estados achados nos frames soltos:

- **Card frente** (`Frame 237` 358:375): nome em 2 linhas (o número ou "Vet." grande, ex.: "Anatomia **2**", "Análises Clínicas **Vet.**") e **ponto vermelho** quando há aula.
- **Ponto vermelho pulsando** (`Frame 238` 343:729: duas opacidades = animação).
- **Card verso / hover** (`Frame 237`): "7º Andar - Sala 701" e **"Status: Em Aula · Prof. A · 18:30 - 20:10"** (fundo azul) ou badge verde **"Status: Livre"**.
- **Card em hover cresce** (`Frame 2` 5:187).
- **Alertas** no canto do card (`Frame 249` 358:316): ícone "!" que expande para **"Falta de material"** e ícone de chave que expande para **"Laboratório fechado"**. Isso **não está no plano** e não tem tabela (Q-P2).

**Regras:** só `VER_PAINEL_AO_VIVO`; atualização periódica (intervalo em Q-P3); "em aula" = existe bloco aprovado agora; o mock atual já tem `EM_AULA`, `LIVRE` e `EM_MANUTENCAO` (este último não aparece no Figma).

**Dados:** `getStatusAoVivo()` **já existe**. Acrescentar ao item `status`: `alertas: [{ tipo: 'FALTA_MATERIAL'|'FECHADO', descricao }]` ⚠️. Endpoint previsto: `GET /api/laboratorios/status-ao-vivo` (plano, seção 2).

#### Grade / gestão de laboratórios — D2

O Figma tem **uma grade só** (343:572), e ela é o painel ao vivo. Não há outra grade de "gestão". Proposta: **o painel ao vivo é a grade**; a "gestão" (criar, editar, desativar) fica no **Inventário** (3.9). Ver Q-P1.

#### Dashboard do laboratório — D3 (`Pag_Tecnicos` 358:763, **wireframe**)

Cabeçalho "Laboratório de / **Anatomia** / Sala 701 / 7º Andar". Widgets, cada um com filtro **Dia/Semana/Mês** (`Frame 268` 444:410):

1. **Agendamentos** (número, ex.: 10)
2. **Professores mais frequentes**
3. **Horário mais solicitado**
4. Widget sem título (só a letra "l")
5. Coluna alta à direita, sem título
6. **Lista de agendamentos na semana**
7. Bloco grande sem título

Os itens 4, 5 e 7 não têm conteúdo (Q-P4). Como se chega aqui: provável clique no card da grade (Q-P1). Referência antiga: branch local `feature/prototype-dashboard` (`recharts`, `lucide-react`), mas **não instalar** biblioteca sem combinar.

```js
// entities/laboratorio/api/laboratorioApi.js
getDashboardLaboratorio(id, periodo: 'DIA'|'SEMANA'|'MES')
  → { laboratorio: { id, nome, localizacao, area_codigo },
      total_agendamentos,
      professores_frequentes: [{ docente_id, docente_nome, total }],
      horarios_mais_solicitados: [{ hora_inicio, total }],
      agendamentos_semana: [{ reserva_id, data, hora_inicio, hora_fim, docente_nome, disciplina, status }] }
                                              GET /api/laboratorios/:id/dashboard?periodo= ⚠️
```

**Imagens:** nenhuma; ícones "!" e chave entram no `Icon` (U2).

| #   | Subtask                                                                                                                                           | Entrega                                                         | Tam. |   Depende de   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | :--: | :------------: |
| P1  | `LabStatusCard` (`entities/laboratorio`): frente com nome e ponto pulsante, verso/hover com local e status, badges de alerta                      | Card nos 3 estados + `prefers-reduced-motion`                   |  M   |       U7       |
| P2  | Página do painel ao vivo: título, `SegmentedControl` Saúde/Tecnologia, grade responsiva, atualização periódica, estados (carregando, vazio, erro) | Substitui o placeholder de `/painel/tecnico`                    |  M   | B1, U6, U9, P1 |
| P3  | Mock de alertas no `getStatusAoVivo()` + testes                                                                                                   | Campo `alertas`                                                 |  P   |      Q-P2      |
| P4  | Dashboard do laboratório: rota `/painel/tecnico/laboratorios/:id`, cabeçalho e os widgets 1, 2, 3 e 6 com filtro de período                       | Widgets com mock; sem gráfico até combinar a biblioteca         |  G   |  P2, U6, Q-P4  |
| P5  | Mock `getDashboardLaboratorio()` + testes                                                                                                         | Dados por período                                               |  P   |       —        |
| P6  | Testes do painel                                                                                                                                  | Filtro por área, card em aula × livre, sem permissão não acessa |  P   |       P2       |

---

### 3.7 Fila de aprovação (`Q`)

**Objetivo:** Técnico e Coordenação aprovam ou rejeitam os pedidos **PENDENTE**.

**Figma:** **não existe** (precisa de desenho, Q-Q0). Proposta de tela abaixo para não travar; o visual segue os cards e o `Modal` já desenhados.

**Regras**

- Permissão `APROVAR_AGENDAMENTOS`.
- Rejeitar **exige justificativa** (`aprovacoes.justificativa`, o plano diz "com justificativa"); aprovar não.
- Ao aprovar, avisar se houver **conflito** com outro bloco aprovado (inclui o buffer de 5 min) ou se a data já passou do limite de 72 h.
- Técnico vê todas as áreas ou só a dele (`usuarios.area_id`)? Q-Q1.
- ✅ Aprovar ou rejeitar vale para o **pedido inteiro**, com todos os grupos (Q-Q2, 10/11/2026).

**Dados**

```js
getReservasPendentes()   // já existe; incluir docente_nome, pap_codigo, blocos[]
decidirReserva(id, { decisao: 'APROVADA'|'REJEITADA', justificativa })
  → { reserva_id, decisao, decidido_em }     POST /api/reservas/:id/aprovacao ⚠️ (grava em aprovacoes)
```

| #   | Subtask                                                                                                                                    | Entrega                                                                         | Tam. |   Depende de    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | :--: | :-------------: |
| Q0  | **Desenho no Figma** da fila e do modal de decisão                                                                                         | Frames novos                                                                    |  —   |        —        |
| Q1  | Página `/painel/tecnico/aprovacoes`: lista (`DataTable` ou cards) com filtros por área, laboratório e data; contador na aba do header (B2) | Lista com mock                                                                  |  M   |   B2, U14, U9   |
| Q2  | Modal de decisão: detalhes (reusa V2), aviso de conflito, Aprovar / Rejeitar com `TextArea` obrigatório                                    | Decisão no mock + `Toast`                                                       |  M   | Q1, V2, U4, U10 |
| Q3  | Mock `decidirReserva()` (muda o status, grava a aprovação, revalida conflito) + testes                                                     | Função testada                                                                  |  P   |        —        |
| Q4  | Testes da tela                                                                                                                             | Rejeitar sem justificativa bloqueia; aprovação some da fila; Docente não acessa |  P   |       Q2        |

---

### 3.8 Coordenação: relatórios e gestão de usuários (`R`)

**Figma:** **não existe nenhuma das duas** (Q-R0). O bloco E1 do plano só cria as abas placeholder.

#### Relatórios gerenciais (`VER_RELATORIOS`)

Proposta mínima (para validar em Q-R1): taxa de ocupação por laboratório e por área, total de reservas por status, taxa de aprovação/rejeição, docentes que mais reservam, horários de pico, média do feedback por laboratório; filtro por período e área; exportar CSV (Q-R2).

```js
// entities/relatorio/api/relatorioApi.js
getRelatorioOcupacao({ inicio, fim, area_codigo })
  → { por_laboratorio: [{ laboratorio_id, nome, horas_reservadas, horas_disponiveis, ocupacao_pct }],
      por_status: { PENDENTE, APROVADA, REJEITADA, CANCELADA },
      top_docentes: [{ docente_id, nome, total }],
      picos: [{ hora_inicio, total }] }        GET /api/relatorios/ocupacao?inicio=&fim=&area= ⚠️
```

#### Gestão de usuários (`GERENCIAR_USUARIOS`)

**Backend pronto na `develop`:** `GET /api/users` (Técnico e Coordenação), `GET /api/users/:id`, `POST /api/users`, `PUT /api/users/:id` e `DELETE /api/users/:id` (só Coordenação; o DELETE **desativa**, `ativo = FALSE`). Campos: `nome, email, matricula, perfil, curso_vinculado` (Docente), `setor` (Coordenação), `turno` e `area_id` (Técnico), `ativo`, `criado_em`.

```js
// entities/user/api/userApi.js  (pode já chamar o backend real, porque ele existe)
listarUsuarios({ perfil, ativo, busca })   GET /api/users
criarUsuario(dados)                        POST /api/users
atualizarUsuario(id, dados)                PUT /api/users/:id
desativarUsuario(id)                       DELETE /api/users/:id
```

| #   | Subtask                                                                                                                                                                              | Entrega                                                                   | Tam. |    Depende de     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | :--: | :---------------: |
| R0  | **Desenho no Figma** de relatórios e usuários                                                                                                                                        | Frames novos                                                              |  —   |       Q-R1        |
| R1  | Relatórios: página com filtros (período, área) e cartões de indicadores + tabelas                                                                                                    | Tela com mock, sem gráfico até combinar a biblioteca                      |  G   | E1, U6, U14, Q-R1 |
| R2  | Usuários: lista com busca e filtro por perfil e situação                                                                                                                             | ✅ Feito (PR `feat/gestao-usuarios`): tabela no desktop, cards no celular |  M   |   E1, U14, U11    |
| R3  | Usuários: modal criar/editar com campos condicionais por perfil e desativar com confirmação. **Área obrigatória para Técnico** e enviada só para Técnico (decisão da PO, 09/11/2026) | ✅ Feito (PR `feat/gestao-usuarios`)                                      |  M   |    R2, U3, U4     |
| R4  | `userApi` (mock + real) + testes                                                                                                                                                     | ✅ Feito (PR `feat/gestao-usuarios`)                                      |  P   |         —         |

---

### 3.9 Inventário (`I`)

**Objetivo:** Técnico e Coordenação mantêm os laboratórios e os equipamentos de cada um (README: "inventário manual e descritivo").

**Figma:** **não existe.** Referências: a grade 343:572 e o painel do laboratório no wizard (217:337), que mostra descrição, local, capacidade e lista de equipamentos.

**Regras (backend na `develop` (PR #10)):**

- Laboratório: `area_id`, `nome` (único por área), `localizacao`, `capacidade`, `descricao` (até 2000 caracteres), `ativo`.
- **A área não pode mudar** depois de criada (`PUT` responde 400).
- Criar e editar: Técnico e Coordenação. **Excluir: só Coordenação.** A permissão `GERENCIAR_LABORATORIOS` cobre os dois perfis, então o botão de excluir precisa de outra checagem (Q-I1).
- Docente não vê laboratórios inativos.
- Equipamento: `nome`, `descricao`, `patrimonio` (único), `quantidade`, `estado` (`OPERACIONAL` / `EM_MANUTENCAO` / `INATIVO`), `bancada_id` opcional; `atualizado_por` e `atualizado_em` automáticos. **Não há rota de equipamentos.**
- As **bancadas** existem só para o QR Code (`bancadas.qr_token`). Sem QR Code, ficam no inventário? Q-I2.

```js
getLaboratorios({ area_codigo, ativo })   GET /api/laboratorios          (na `develop` (PR #10))
criarLaboratorio(dados)                   POST /api/laboratorios          (existe)
atualizarLaboratorio(id, dados)           PUT /api/laboratorios/:id       (existe; sem area_id)
excluirLaboratorio(id)                    DELETE /api/laboratorios/:id    (existe; só Coordenação)
getEquipamentos(laboratorioId) → [{ id, laboratorio_id, bancada_id, nome, descricao, patrimonio,
                                    quantidade, estado, atualizado_por, atualizado_em }]
                                          GET /api/laboratorios/:id/equipamentos ⚠️
criarEquipamento / atualizarEquipamento / excluirEquipamento     /api/equipamentos ⚠️
```

**Imagens:** foto do laboratório (Q-W8: onde guardar, `foto_url` não existe no banco).

| #   | Subtask                                                                                                                                                                  | Entrega                               | Tam. |      Depende de      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- | :--: | :------------------: |
| I0  | **Desenho no Figma**                                                                                                                                                     | Frames novos                          |  —   |          —           |
| I1  | Lista de laboratórios por área (`SegmentedControl` + `DataTable`), com busca e filtro ativo/inativo                                                                      | Tela `/painel/tecnico/laboratorios`   |  M   |     B2, U6, U14      |
| I2  | Modal criar/editar laboratório (área travada na edição, contador de 2000 caracteres, `Switch` ativo) e excluir (só Coordenação)                                          | Form validado                         |  M   | I1, U3, U4, U10, U16 |
| I3  | ✅ Equipamentos de um laboratório: lista, criar/editar/excluir, badge de estado (tarefa #21)                                                                             | `EquipamentosModal` na gestão de labs |  M   |        I2, U7        |
| I4  | Mocks de laboratórios (CRUD em memória) e equipamentos + testes; a `feat/laboratorios` já foi mergeada (PR #10): dá para trocar o mock de laboratórios pelo backend real | Funções acima                         |  M   |          —           |

---

### 3.10 Header: configurações, mensagens e notificações (`H`)

> **Atualização de 25/11/2026:** as **mensagens internas (chat) saíram do escopo**. Ignore a proposta de mensagens, a rota `/api/mensagens`, a subtask H3 e a pergunta Q-H2. As notificações já são reais (H2, tarefa #19).

Continuação do **B3** (que só cria os dropdowns com conteúdo placeholder). Vale para **todos os perfis** (`VER_CONFIGURACOES`, `VER_MENSAGENS`, `VER_NOTIFICACOES`).

**Figma:** só os ícones do header do Docente (98:378): **ⓘ info**, **balão de chat**, **sino** e **avatar + "…"**. Não há telas. O header do Técnico (343:572) não tem logo nem ícones, só as abas; o plano (B1–B3) já decidiu um header comum, então seguir o plano.

**Proposta mínima (validar em Q-H1 a Q-H4)**

- **Notificações:** dropdown com lista (pedido aprovado/rejeitado, troca recebida, novo pedido na fila para o Técnico), marcar como lida, contador no sino.
- **Mensagens internas:** lista de conversas e conversa simples (texto), sem tempo real no MVP.
- **Configurações:** página com os dados do perfil (nome, email, matrícula, curso/setor/turno conforme perfil); edição só do que o perfil pode mudar; trocar senha depende do backend.
- **Info (ⓘ):** ajuda/legenda da tela atual (Q-H4).

```js
// entities/notificacao/api/notificacaoApi.js  ⚠️ sem tabela
getNotificacoes() → [{ id, tipo, titulo, mensagem, lida, criado_em, link }]   GET /api/notificacoes ⚠️
marcarComoLida(id)                                                          PATCH /api/notificacoes/:id ⚠️
// entities/mensagem/api/mensagemApi.js  ⚠️ sem tabela
getConversas() → [{ id, participante: { id, nome, perfil }, ultima_mensagem, nao_lidas }]
getMensagens(conversaId) / enviarMensagem(conversaId, texto)               /api/mensagens ⚠️
// Configurações usam o que já existe:
getMeuPerfil()            GET /api/users/:id   (id do JWT)
atualizarMeuPerfil(dados) PUT /api/users/:id   ⚠️ hoje só a Coordenação pode usar o PUT
```

| #   | Subtask                                                                                         | Entrega                                   | Tam. |  Depende de   |
| --- | ----------------------------------------------------------------------------------------------- | ----------------------------------------- | :--: | :-----------: |
| H1  | Página de Configurações (`/configuracoes`) com dados do perfil, só leitura no MVP               | Dados do usuário logado                   |  M   |    B3, U16    |
| H2  | ✅ Dropdown de Notificações com contador, lista, "marcar como lida" e estado vazio (tarefa #19) | `NotificacoesLista` + `/api/notificacoes` |  M   |  B3, U15, U9  |
| H3  | ~~Mensagens internas: lista de conversas e conversa~~ (removido do escopo)                      | Mock em memória                           |  G   | B3, U15, Q-H2 |
| H4  | Testes de notificações (sem mocks no código)                                                    | Funções acima                             |  P   |       —       |

---

### 3.11 Outros estados achados no Figma (`O`)

| #   | Item                                                                    | Onde                                                                             | Entrega                                                                                                                           | Tam. | Depende de |
| --- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| O1  | **Busca expansível do Histórico**: lupa vira campo de texto             | `Frame 241` 358:127; aberta em 263:863, 300:1583, 263:1175                       | Já é parte do **C4**; usar o `SearchField` (U11)                                                                                  |  —   |    U11     |
| O2  | **Toggle de visualização** "cards × calendário" sob "Meus Laboratórios" | 98:378, 263:235, 263:1175; ícones em 332:392 e 332:393                           | **Feito como aba Calendário** (PR #84), e não como toggle                                                                         |  M   | Q-O1, U12  |
| O3  | **Página 404** de verdade (hoje é um `<h1>` inline no `App.jsx`)        | ✅ Feito (PR `feat/gestao-turmas`): página com logo, texto e botão para o início | P                                                                                                                                 |  —   |
| O4  | **Ilustração dos cards por área** (Saúde × Tecnologia)                  | `Frame 68` 166:461, `Frame 69` 166:456                                           | Espaço preparado no `ReservaCard` (`areaIllustrations.js` + `.reserva-card__illustration`); aguardando assets em `shared/assets/` |  P   |     C1     |
| O5  | **Rota sem permissão** (403): hoje o `ProtectedRoute` redireciona       | ✅ Feito (PR `feat/gestao-turmas`): mensagem amigável com botão para o painel    | P                                                                                                                                 |  —   |

---

### 3.12 Cadastro de turmas (`T`)

**Objetivo:** cadastrar manualmente as turmas da instituição, para o Docente escolher a turma no passo 1 do Wizard em vez de digitar os dados. Decisão da PO de 09/11/2026 (Q-W2).

**Figma:** **não existe.** Seguir o visual da Gestão de Usuários (3.8): lista com busca e filtros, Modal de criar/editar e ConfirmDialog para desativar.

**Quem acessa:** **só a Coordenação** (Q-T1), numa aba **"Turmas"** do painel, com a permissão nova `GERENCIAR_TURMAS`. (Laboratórios continuam com Coordenação e Técnicos: `GERENCIAR_LABORATORIOS`.)

**Campos da turma** (a partir do painel "Detalhes da turma" do Figma, 201:723)

| Campo                                 | Tipo                                 | Obrigatório |
| ------------------------------------- | ------------------------------------ | :---------: |
| Curso                                 | texto                                |     ✅      |
| Disciplina                            | texto                                |     ✅      |
| Período                               | texto (ex.: "3º período")            |     ✅      |
| Código da turma                       | texto único (ex.: `ARA040NNA`)       |     ✅      |
| Turno                                 | Manhã · Tarde · Noite                |     ✅      |
| Modalidade                            | Presencial · Híbrida · EAD           |     ✅      |
| Quantidade de alunos                  | número                               |     ✅      |
| Dias da semana                        | múltipla escolha (Seg–Sáb)           |     ✅      |
| Horário                               | início e fim (`TimeRangePicker`)     |     ✅      |
| Docente responsável (**um só**, Q-T2) | busca entre usuários Docentes ativos |     ✅      |
| Líder da turma                        | texto                                |      —      |
| Ativa                                 | `Switch`                             |     ✅      |

```js
// entities/turma/api/turmaApi.js   ⚠️ rotas ainda não existem no backend
listTurmas({ busca, curso, turno, ativa })   GET    /api/turmas
getTurma(id)                                 GET    /api/turmas/:id
createTurma(dados)                           POST   /api/turmas
updateTurma(id, dados)                       PUT    /api/turmas/:id
deactivateTurma(id)                          DELETE /api/turmas/:id   (desativação lógica)
getMinhasTurmas()                            GET    /api/turmas/minhas  (as turmas do Docente logado, usada no Wizard)
```

| #   | Subtask                                                                                                                                             | Entrega                                                                         | Tam. |               Depende de               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | :--: | :------------------------------------: |
| T1  | `turmaApi` (mock em memória + real quando houver rota) + testes; o `getMinhasTurmas` do W2 passa a sair daqui                                       | Funções acima                                                                   |  P   |                   W2                   |
| T2  | Lista de turmas: busca (curso, disciplina, código), filtros de turno e situação, tabela no desktop e cards no celular                               | ✅ Feito (PR `feat/gestao-turmas`): aba "Turmas" (tabela desktop, cards mobile) |  M   |         T1, R2 (mesmo padrão)          |
| T3  | Modal criar/editar com validação (código único, horário com fim depois do início, ao menos um dia, docente responsável) e desativar com confirmação | ✅ Feito (PR `feat/gestao-turmas`): modal validado e ConfirmDialog              |  M   |          T2, U3, U4, U13, U16          |
| T4  | Importação de turmas por CSV (opcional, útil para carregar a instituição inteira)                                                                   | Upload + prévia + relatório de erros por linha                                  |  M   | T2, U17, rota de importação no backend |

---

## 4. Ordem sugerida e paralelismo (duas pessoas no front)

Os blocos B e C do plano vêm antes de tudo: quase toda tela depende do `AppShell` (B1), das abas (B2) e do `ReservaCard` (C1).

| Fase | Pessoa 1                  | Pessoa 2                    | Resultado                           |
| ---- | ------------------------- | --------------------------- | ----------------------------------- |
| 0    | B1, B2, B3 (+ U2, U15)    | C1, C2 (+ U7, U8)           | Shell e card prontos                |
| 1    | U1, U3, U5, U10           | C3, C4 (+ U11), C5 (+ U9)   | Painel do Docente completo          |
| 2    | W1 → W3 → W4              | W2 → W5 (regras com testes) | Wizard até o passo 2                |
| 3    | W6 (+ U12)                | W7 (+ U13)                  | Data e hora                         |
| 4    | W8 → W9                   | K1 → K2 → K3 → K4           | Agendar e dar aula de ponta a ponta |
| 5    | U6, P1 → P2 → P3 → P6     | V1 → V2, Q3 → Q1 → Q2 → Q4  | Técnico: painel ao vivo e fila      |
| 6    | P5 → P4                   | I4 → I1 → I2 → I3           | Dashboard do lab e inventário       |
| 7    | H4 → H2 → H1              | R4 → R2 → R3                | Header funcional e usuários         |
| 8    | L1 → L2 → L3 → L4, O3, O5 | R1 (depois do desenho), H3  | Acabamento                          |

As telas sem Figma (Q, R, I, H, X) podem ser **desenhadas em paralelo** às fases 1–4, para estarem prontas na fase 5.

> **Situação em 12/11/2026:** as fases 0 a 3 estão concluídas (componentes, mocks, regras e Wizard, PRs #52 a #59) e o backend de reservas já foi ajustado (PRs #63 e #64). A ligação das listas, da fila de aprovação e da gestão de laboratórios está nos PRs #67 e #68, que vão ser combinados com a entrega do colega das tarefas de front; Minha conta ainda não começou.

**Arquivos que geram conflito (combinar antes ou deixar uma pessoa só)**

| Arquivo                                                   | Quem mexe                                   | Como evitar conflito                                                                                                                                                 |
| --------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/app/App.jsx` (rotas)                        | L3, V4, P2, P4, Q1, R1, R2, I1, H1, O3      | Uma pessoa adiciona **todas as rotas novas de uma vez** apontando para páginas placeholder (subtask pequena logo depois do B1); depois cada um só mexe na sua página |
| `entities/user/model/permissions.js`                      | I2 (permissão de excluir laboratório), Q-I1 | Só uma subtask altera; mudar também `permissions.test.js`                                                                                                            |
| Config das abas do header (B2)                            | Q1 (contador), R1, R2, I1, P4               | Abas novas entram junto com o "PR de rotas" acima                                                                                                                    |
| `shared/ui/*`                                             | Todas as `U`                                | **Uma subtask = um componente = um PR pequeno.** Não editar o componente de outra pessoa dentro de um PR de tela                                                     |
| `shared/ui/Button` (U1)                                   | Todos os botões                             | Fazer U1 **cedo** (fase 1) e manter a API atual compatível                                                                                                           |
| `app/` (provider do `Toast`, U8)                          | U8                                          | Só U8 mexe no provider                                                                                                                                               |
| `entities/reserva/api/reservaApi.js` e `reservas.mock.js` | W5, W8, K2, V1, Q3                          | Uma função nova por subtask; não reformatar o arquivo inteiro. Se der, separar em `disponibilidadeApi.js` (W5)                                                       |
| `entities/laboratorio/api/*`                              | W2, P3, P5, I4                              | Mesmo cuidado; I4 é quem troca pelo backend real                                                                                                                     |
| `app/styles/global.css` (tokens)                          | U1, U6, U7                                  | Novos tokens de cor (verde, vermelho, amarelo do DS) entram **todos no U1**                                                                                          |

---

## 5. Subtasks boas para iniciante

Dá para fazer com um guia passo a passo, como foi feito na tela de Intro (PR #13). Ordem da mais fácil para a menos fácil:

| #            | Subtask                        | Por que é boa                                   | O que pratica                               |
| ------------ | ------------------------------ | ----------------------------------------------- | ------------------------------------------- |
| L1           | `LoadingScreen` estático       | Igual à Intro: tela parada, imagens já baixadas | CSS, posicionamento, imagens no Vite        |
| O3           | Página 404                     | Sem dados, sem estado                           | JSX, `<Link>`, rota                         |
| U5           | `Stepper`                      | Componente pequeno, só props                    | Props, `map`, CSS                           |
| U7           | `Badge`                        | Variantes por prop                              | Props, classes condicionais                 |
| U6           | `SegmentedControl`             | Estado simples + acessibilidade                 | `useState`, `onChange`, `role="radiogroup"` |
| U10          | `TextArea`                     | Copiar o padrão do `TextField`                  | Formulário controlado                       |
| L2           | Animação das esferas (nível 2) | Visual, sem dados                               | `@keyframes`, `prefers-reduced-motion`      |
| K2 / V1 / H4 | Mocks + testes de uma função   | Lógica pura, sem tela                           | JS, `Promise`, Jest                         |
| O4           | Ilustração por área no card    | Pequena e visual                                | Import de imagens, props                    |

Evitar para iniciante: W5 (regras com datas), W7 (timeline), U3 (foco preso no modal), U12/U13 (calendário e rodas), P4.

---

## 6. Contagem

| Seção                                      |                         Subtasks                          |
| ------------------------------------------ | :-------------------------------------------------------: |
| Componentes compartilhados (U1–U17)        |                            17                             |
| Loading (L1–L4)                            |                             4                             |
| Wizard (W1–W9)                             |                             9                             |
| Começar/Finalizar e feedback (K1–K4)       |                             4                             |
| Ver detalhes (V1–V4)                       |                             4                             |
| Troca de horário (X0–X3)                   |                             4                             |
| Técnico: painel, grade e dashboard (P1–P6) |                             6                             |
| Fila de aprovação (Q0–Q4)                  |                             5                             |
| Coordenação (R0–R4)                        |                             5                             |
| Inventário (I0–I4)                         |                             5                             |
| Header (H1–H4)                             |                             4                             |
| Outros (O1–O5)                             |                             5                             |
| Cadastro de turmas (T1–T4)                 |                             4                             |
| **Total**                                  | **76** (4 delas são de desenho no Figma: X0, Q0, R0 e I0) |

---

## 7. Perguntas em aberto

Nada aqui foi decidido. Cada item depende de produto ou de desenho.

**Gerais**

- **Q-G1.** ✅ **Resolvida (PR #13).** ~~O guia da tela de Intro e as imagens `shared/assets/brand/*.svg` estão **só na branch `docs/guia-tela-intro`** (sem PR). A seção 6 do plano aponta para o guia como se ele estivesse na `develop`. Vai abrir o PR?~~
- **Q-G2.** ✅ **Resolvida (PR #12).** ~~A seção 3 do plano diz que o `feat/dashboard-base` está "em andamento, sem PR", mas ele já foi mergeado (PR #12). Atualizar.~~
- ~~**Q-G3.**~~ ✅ **Resolvida (10/11):** o backend gera um código curto (`SAU-2026-00042`); até lá, `#id`.
- **Q-G4.** Biblioteca de gráficos para P4 e R1: usar `recharts` (como no protótipo antigo) ou fazer em SVG/CSS?

**Loading**

- **Q-L1.** _(Padrão implementado na #22; aguardando validação da PO)_ Quando a tela de Loading aparece: implementado como `fallback` do carregamento lazy das páginas, com atraso mínimo de **300 ms** (`DEFAULT_LOADING_DELAY_MS`) para não piscar. Confirmar com a PO se o gatilho e o atraso atendem.
- **Q-L2.** _(Padrão implementado na #22; aguardando validação da PO)_ Qual nível de animação (1, 2 ou 3)? Implementado no **nível 2** (cada uma das 7 esferas com órbita curta e atraso escalonado só em CSS, `transform` e `opacity`, sem biblioteca externa). Confirmar com a PO/design se há ajuste desejado no ritmo.

**Wizard**

- **Q-W1.** ✅ **Resolvida (PO, 09/11/2026):** a PAP é um **arquivo anexado** pelo Docente, pedido no passo 2 só quando o laboratório escolhido for de Saúde. ~~O PAP é pedido no **passo 1**, mas a área (Saúde/TI) só é escolhida no **passo 2**. Mover o PAP para depois do passo 2, ou trocar a ordem dos passos?~~
- **Q-W2.** ✅ **Resolvida (PO, 09/11/2026):** as turmas vêm de um **cadastro manual** (seção 3.12). ~~De onde vêm curso, matéria, período, turma e os "Detalhes da turma" (líder, turno, tipo, horário, dias)? Não há tabela de turmas. Texto livre no MVP ou criar `turmas`?~~ A parte da `qtd_alunos` editável virou a Q-W11.
- **Q-W3.** ✅ **Resolvida (PO, 09/11/2026):** **um laboratório e uma data por pedido** no MVP; mais datas dependem do backend. ~~A trava permite até **10 datas** por reserva, mas o Figma escolhe **uma data**. Um pedido tem uma data só, ou o calendário deve permitir marcar várias?~~
- **Q-W4.** ✅ **Resolvida (PO, 09/11/2026):** o time cria a revisão e a tela de sucesso sem Figma (especificadas na seção 3.2). ~~Não há tela de **revisão/confirmação** nem de sucesso. Desenhar?~~
- **Q-W5.** ✅ **Resolvida (PO, 09/11/2026):** amarelo = mais de 50% das horas do turno reservadas. ~~Qual o limite de "turno quase ocupado" (amarelo)?~~
- ~~**Q-W6.**~~ ✅ **Resolvida (10/11):** o rosa marca os dias de aula da turma.
- ~~**Q-W7.**~~ ✅ **Resolvida (10/11):** contínua por turno, com rolagem e buffer hachurado; só leitura.
- **Q-W8.** ✅ **Resolvida (PO, 09/11/2026):** a ideia é fotografar os laboratórios (`foto_url` no backend); se não der até o MVP, **ícone genérico por área**. ~~Fotos dos laboratórios: onde ficam? `laboratorios` não tem `foto_url`.~~
- **Q-W9.** ✅ **Resolvida (PO, 09/11/2026):** TI tem os mesmos limites de Saúde: **mínimo de 72 h e máximo de 15 dias**. O bloco de 50 min continua só em Saúde. ~~TI tem antecedência máxima? E duração de bloco?~~
- **Q-W10.** ✅ **Resolvida (PO, 09/11/2026):** **o Docente escolhe o horário de cada grupo**, na mesma data. ~~O fracionamento gera grupos em sequência no mesmo dia ou o Docente escolhe o horário de cada grupo?~~
- **Q-W11.** ✅ **Resolvida (PO, 09/11/2026):** o Docente não tem como garantir quantos alunos vão, então o pedido **não tem campo de quantidade**; a tela mostra quantas pessoas o laboratório comporta, como orientação. ~~O Docente pode alterar a quantidade de alunos no pedido?~~
- **Q-W12.** ✅ **Resolvida (PO, 09/11/2026):** PAP em **JPG, PNG ou PDF, até 5 MB**.

**Turmas**

- **Q-T1.** ✅ **Resolvida (PO, 09/11/2026):** **só a Coordenação** cadastra turmas. Laboratórios: Coordenação e Técnicos.
- **Q-T2.** ✅ **Resolvida (PO, 09/11/2026):** **um docente responsável por turma**.

**Aula e feedback**

- **Q-K1.** A partir de quando o "Começar aula" aparece (ex.: 15 min antes)? Aparece em todos os cards de hoje ou só no próximo? Se o Docente não clicar, o que acontece?
- **Q-K2.** A nota do feedback é obrigatória? Dá para pular o feedback? Quem vê os feedbacks (Técnico, Coordenação, relatórios)?

**Detalhes**

- **Q-V1.** O botão "Ver Detalhes" ao lado do Histórico abre o quê: o histórico completo, ou os detalhes do card selecionado?
- ~~**Q-V2.**~~ ✅ **Resolvida (10/11):** pendente sempre; aprovado até 24 h antes.

**Troca de horário**

- ~~**Q-X1.**~~ ✅ **Resolvida (24/11):** as duas coisas. Pode oferecer um horário aprovado dele no mesmo laboratório (troca mútua) ou só pedir (cessão: se aceita, o horário vira uma reserva nova e aprovada de quem pediu).
- ~~**Q-X2.**~~ ✅ **Resolvida (24/11):** não. A troca vale quando o outro professor aceita.
- ~~**Q-X3.**~~ ✅ **Resolvida (24/11):** até 72 h antes do horário (o pedido ou o oferecido, o que vier primeiro); depois disso o pedido expira sozinho.
- ~~**Q-X4.**~~ ✅ **Resolvida (24/11):** no sino de notificações do header.

**Técnico**

- **Q-P1.** A "Grade / gestão de laboratórios" (D2) é a própria grade do painel ao vivo, com a gestão no Inventário? Clicar no card abre o dashboard do laboratório (358:763)?
- **Q-P2.** Os alertas **"Falta de material"** e **"Laboratório fechado"** (`Frame 249`) existem? Quem cria (Técnico manualmente? ocorrências?) e onde ficam no banco? Eles substituem o `EM_MANUTENCAO` do mock?
- **Q-P3.** De quanto em quanto tempo o painel ao vivo atualiza?
- **Q-P4.** O que vai nos widgets sem título do dashboard do laboratório (358:763) e o que é a aba **"Visão Geral"** (343:572)?

**Aprovação**

- **Q-Q0.** Desenho da fila.
- **Q-Q1.** ✅ **Resolvida (PO, 09/11/2026):** todo Técnico tem uma área obrigatória (`usuarios.area_id`) e aprova os pedidos dos laboratórios dessa área. ~~O Técnico aprova só a área dele ou todas?~~
- ~~**Q-Q2.**~~ ✅ **Resolvida (10/11):** vale para o pedido inteiro.

**Coordenação**

- **Q-R0.** Desenho de relatórios e usuários.
- **Q-R1.** Quais indicadores entram no relatório?
- **Q-R2.** Precisa exportar (CSV/PDF)?
- ~~**Q-R3.**~~ ✅ **Resolvida:** o auto-cadastro público foi descontinuado por segurança institucional. Todas as contas são cadastradas pela Coordenação na aba Usuários.

**Inventário**

- **Q-I1.** Excluir laboratório é só da Coordenação (backend), mas `GERENCIAR_LABORATORIOS` é dos dois perfis. Criar uma permissão `EXCLUIR_LABORATORIO` só para a Coordenação?
- **Q-I2.** Sem QR Code, as **bancadas** continuam existindo no inventário?
- **Q-I3.** O Técnico pode mudar o estado de um equipamento para "Em manutenção", e isso deve aparecer no painel ao vivo?

**Header**

- **Q-H1.** O que o Docente pode mudar em Configurações? Tem troca de senha? (Hoje o `PUT /api/users/:id` é só da Coordenação.)
- ~~**Q-H2.**~~ ✅ **Encerrada (25/11):** mensagens internas removidas do escopo.
- **Q-H3.** Quais eventos geram notificação? Email também?
- **Q-H4.** O que o ícone ⓘ do header mostra?

**Outros**

- **Q-O1.** ✅ **Resolvida (16/11):** a visão de calendário entrou como aba **Calendário** (PR #84), para Docente, Técnico e Coordenação, e não como toggle.

---

## 8. Sugestão para o `PLANO_IMPLEMENTACAO_FRONTEND.md`

Não editei o plano. Sugestões de linhas:

1. No topo, logo abaixo da linha "Fonte do design":
   > Subtasks das demais telas (wizard, aula, aprovação, técnico, coordenação, inventário, header e loading): [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md).
2. Na seção 1.5: o design system de verdade está no frame **`A4 - 1` (332:139)**, não só no 314:126, e o arquivo **não tem variáveis**.
3. Na seção 3: marcar `feat/dashboard-base` como ✅ mergeada (PR #12) e acrescentar `docs/guia-tela-intro` (guia da Intro + imagens, ✅ mergeada no PR #13) e `feat/reservation` (backend pronto, sem merge).
4. Nas linhas do bloco D (seção 5): "detalhado em `PLANO_SUBTASKS_TELAS.md`, seção 3.6".
