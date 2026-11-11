# 📊 Relatório Geral de Progresso do Sistema: SERLabs

> **Status consolidado em:** 10/11/2026  
> **Repositório:** `ser-labs` (Monorepo: Frontend FSD React 19 + Backend Node.js MVC + MySQL Docker)  
> **Objetivo:** Registro unificado de todas as entregas concluídas, pull requests mergeados, itens em andamento/code review e decisões arquiteturais do projeto.

---

## 1. Visão Geral das Entregas

O projeto SERLabs atingiu maturidade nas camadas fundamentais de frontend compartilhado, regras puras de agendamento de laboratórios, gestão de usuários com controle de permissões por perfil (RBAC) e tratamento centralizado de erros no backend.

```
[Autenticação & Perfis] ──► [Gestão Usuários (Coordenação)] ──► [Painel do Docente]
                                                                        │
[Regras & Disponibilidade] ◄── [Componentes UI: U1–U17] ◄───────────────┘
          │
          ▼
[Wizard Agendar Lab (W1–W9)] ──► [Backend de Reservas & Handler Central]
```

---

## 2. Histórico de Pull Requests Concluídos e Mergeados na `develop`

| PR | Tipo / Título | Branch de Origem | Principais Entregas |
|:---:|:---|:---|:---|
| **#58** | `feat(backend): perfis e permissões de usuário` | `feat/usuarios-perfis-v2` | Modelagem, rotas e middlewares de controle de acesso RBAC (`DOCENTE`, `TECNICO`, `COORDENACAO`) com testes Jest unitários e de integração. |
| **#56** | `refactor: erros de reservas pelo handler central` | `refactor/reservas-handler-central` | Erros 500 e operacionais de reservas delegados ao handler central de erro da aplicação, padronizando respostas JSON. |
| **#54** | `feat(gestao-usuarios): tela de gestão de usuários e CRUD` | `feat/gestao-usuarios` | Tela completa na aba Usuários da Coordenação, filtros, busca, modal de cadastro/edição, `ConfirmDialog` (U4), cliente `http.js` (`get`, `put`, `del`) e testes. |
| **#53** | `feat(reserva): regras de agendamento e disponibilidade` | `feat/reserva-regras` | Camada de domínio puro em `entities/reserva/model/regras.js` (282 testes Jest: `diaPermitido`, `gerarBlocos`, `temConflito`, `fracionar`, `validarReserva`), mocks de `area`, `turma`, `laboratorio` e API de disponibilidade por mês e dia. |
| **#52** | `feat(shared-ui): TimeRangePicker e Switch` | `feat/ui-timepicker-switch` | Componente `TimeRangePicker` (U13) com rolagem contínua em roda e suporte a múltiplos turnos/intervalos; componente `Switch` acessível (U16). |
| **#51** | `docs: decisões wizard` | `docs/decisoes-wizard` | Registro formal das decisões de produto para o fluxo de agendamento (buffer de 5 min, fracionamento em lotes de 35, regras de 72h–15 dias e anexo PAP). |
| **#50** | `feat(intro): add IntroPage with styling and routing` | `intro-tela` | Página de abertura acessível com esferas decorativas, rotas e redirecionamento de login por perfil. |
| **#49** | `feat(shared-ui): Button variantes e TextArea` | `feat/ui-button-textarea` | `Button` (U1) com variantes (`primary`, `outline`, `ghost`, `danger`), estados de loading e `TextArea` acessível (U10) no padrão do `Field`. |
| **#48** | `feat(shared-ui): Modal e Toast com useToast` | `feat/ui-modal-toast` | `Modal` com portal, foco preso e slot lateral (U3); provider global de notificações `Toast` (U8) com hook `useToast()`; migração do Painel Docente. |
| **#47** | `docs: atualiza planos pós-merges` | `docs/atualiza-planos` | Alinhamento da documentação de progresso do sistema. |
| **#46** | `fix: painel docente review` | `fix/painel-docente-review` | Ajustes do review do painel do docente: status desconhecido sem valor inventado, timer do "Copiado!", rotas centralizadas em `ROUTES` e estados dos modais do histórico. |
| **#43** | `feat(frontend): painel do técnico e coordenação` | `feat/painel-tecnico` | Blocos D, E e F: painel ao vivo, grade de laboratórios, dashboard do laboratório, abas da Coordenação e testes por perfil. |
| **#42** | `merge: develop na main` | `develop` | Release de 06/11: merge da `develop` na `main`, com tudo entregue até o PR #41. |
| **#41** | `feat(dashboard): shell comum e painel do docente` | `feat/dashboard-painel` | Estrutura inicial do Painel do Docente (blocos B e C). |
| **#40** | `docs(frontend): subtasks das telas` | `docs/subtasks-telas` | Especificação detalhada de cada bloco e tela do Figma (`PLANO_SUBTASKS_TELAS.md`). |
| **#15** | `feat: reativação de laboratório` | `feat/laboratorios-reativacao` | Endpoint `PATCH /api/laboratorios/:id/reativar` e tratamento central de erros 500. |
| **#14** | `feat: reservation backend` | `feat/reservation` | Módulo base de reservas no backend (`/api/reservations`). |
| **#13** | `docs: guia da tela intro` | `docs/guia-tela-intro` | Especificação de UX da tela de abertura. |
| **#12** | `feat: dashboard base` | `feat/dashboard-base` | Estrutura inicial de rotas e layout do dashboard. |
| **#11** | `docs: guia do banco de dados e do Docker` | `docs/docker-banco-de-dados` | Documentação de setup do container MySQL e credenciais locais. |
| **#10** | `feat: cadastro de laboratórios e áreas` | `feat/laboratorios` | Endpoints `GET /api/areas` e `GET/POST /api/laboratorios`. |
| **#9** | `fix: ajustes do review do PR #8` | `fix/ajustes-pr-8` | Erros do Express (404 e JSON malformado) passam a responder em JSON, entre outros ajustes pedidos na revisão do #8. |
| **#8** | `test: infraestrutura Jest frontend e backend` | `feat/infra-testes-jest` | Configuração do runner de testes automatizados e suíte inicial. |
| **#7** | `feat(frontend): telas de login` | `feat/-telas-de-cadastro` | Telas de login, cadastro e esqueci a senha, `AuthLayout` e o UI kit inicial. |
| **#6** | `docs: guia de execução local` | `docs/guia-execucao-local` | Documentação de `npm run dev` e variáveis de ambiente. |
| **#5** | `fix: alinha usuarios ao schema e rotas por perfil` | `fix/usuarios-auth` | Proteção inicial de endpoints por perfil. |
| **#3** | `feat: modelagem do banco` | `feat/T17-modelagem-banco` | Modelagem do banco de dados (`backend/db/schema.sql`). |

---

## 3. Tarefas em Andamento / Em Code Review (Abertas)

| PR | Título | Branch | Componentes / Escopo | Status Atual |
|:---:|:---|:---|:---|:---:|
| **#59** | `feat(wizard): implementa wizard de agendamento de laboratórios completo` | `feat/wizard-casca` | Fluxo completo **W1–W9**: Casca com stepper, Passo 1 (Turma), Passo 2 (Lab + PAP), Passo 3 (Data + Horários fracionados com timeline), Passo 4 (Revisão e Envio), `criarReserva` mock e testes automatizados. | 🟡 Aberto (Code Review) |
| **#57** | `feat(shared-ui): componente FileUpload acessível com drag and drop` | `feat/ui-file-upload` | Componente **U17 (`FileUpload`)**: suporte a drag and drop, validação de tipos de arquivo (PDF, JPG, PNG), limite de 5 MB, feedback acessível para leitor de tela e prévia de arquivo. | 🟡 Aberto (Code Review) |
| **#55** | `feat(shared-ui): componentes Stepper e Calendar mensal` | `feat/ui-stepper-calendar` | Componentes **U5 (`Stepper`)** com degradê de preenchimento e **U12 (`Calendar`)** com navegação por teclado e marcação de turnos por dia. | 🟡 Aberto (Code Review) |
| **#45** | `docs: backlog do backend e guia de acesso ao Figma` | `docs/backlog-backend-figma` | Backlog arquitetural e mapeamento de rotas e campos pendentes do backend. | 🟡 Aberto (Code Review) |

---

## 4. Matriz de Componentes Compartilhados (`shared/ui`)

| Ref | Componente | Status | PR / Localização |
|:---:|:---|:---:|:---|
| **U1** | `Button` (variantes `primary`, `outline`, `ghost`, `danger`) | ✅ Concluído | PR #49 (`shared/ui/Button`) |
| **U2** | `IconButton` com ícones inline | ⏳ Pendente | Backlog |
| **U3** | `Modal` (portal acessível, foco preso, slot de aside) | ✅ Concluído | PR #48 (`shared/ui/Modal`) |
| **U4** | `ConfirmDialog` | ✅ Concluído | PR #54 (`shared/ui/ConfirmDialog`) |
| **U5** | `Stepper` de barras com progresso visual | 🟡 Em PR | PR #55 (`shared/ui/Stepper`) |
| **U6** | `SegmentedControl` (pílulas de seleção exclusiva) | ✅ Concluído | PR #43 (`shared/ui/SegmentedControl`) |
| **U7** | `Badge` (status de reserva, cores semânticas) | ⏳ Pendente | Backlog |
| **U8** | `Toast` + `useToast()` provider global | ✅ Concluído | PR #48 (`shared/ui/Toast`) |
| **U9** | `EmptyState`, `ErrorState`, `Skeleton` | ✅ Concluído | PR #43 (`shared/ui/State`) |
| **U10**| `TextArea` acessível integrado ao `Field` | ✅ Concluído | PR #49 (`shared/ui/TextArea`) |
| **U11**| `SearchField` expansível | ⏳ Pendente | Backlog |
| **U12**| `Calendar` mensal genérico | 🟡 Em PR | PR #55 (`shared/ui/Calendar`) |
| **U13**| `TimeRangePicker` (seletor de rodas hora:minuto) | ✅ Concluído | PR #52 (`shared/ui/TimeRangePicker`) |
| **U14**| `DataTable` | ⏳ Pendente | Backlog |
| **U15**| `Menu` / `Popover` ancorado | ⏳ Pendente | Backlog |
| **U16**| `Switch` acessível | ✅ Concluído | PR #52 (`shared/ui/Switch`) |
| **U17**| `FileUpload` (drag and drop, validação 5 MB) | 🟡 Em PR | PR #57 (`shared/ui/FileUpload`) |

---

## 5. Diretrizes de Produto e Arquitetura Consolidadas

1. **Atores e Acesso:**
   * **Aluno:** Não acessa o sistema (sem login, sem cadastro, sem telas).
   * **Docente:** Cria agendamentos de laboratórios, visualiza suas próprias reservas e histórico.
   * **Técnico:** Painel ao vivo de ocupação, avaliação de agendamentos e inventário.
   * **Coordenação:** Herda todos os acessos do Técnico + relatórios gerenciais e CRUD de usuários.
2. **Políticas de Reserva:**
   * Antecedência: Mínimo 72 horas e máximo 15 dias para agendamentos.
   * Fracionamento: Laboratórios de Saúde com lotação padrão de 35 alunos ou limite da sala exigem fracionamento automático em grupos sequenciais de 50 minutos.
   * Buffer técnico: 5 minutos de intervalo entre blocos contíguos de aulas.
   * PAP (Procedimento de Aula Prática): Anexo obrigatório para laboratórios da área de Saúde (JPG, PNG ou PDF até 5 MB).
3. **Backend & Qualidade:**
   * Tratamento centralizado de exceções delegadas ao middleware global de erros (`errorHandler.js`).
   * Testes automatizados obrigatórios via Jest para modelos, serviços e rotas críticas.
