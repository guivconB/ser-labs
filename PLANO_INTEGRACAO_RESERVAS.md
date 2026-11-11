# 🔌 Plano de integração: reservas (backend PR #14) ↔ front-end

> Estudo feito em **10/11/2026** sobre a `develop` em `d53e2a1` (merge do PR #14, `feat/reservation`), mais a varredura de todas as branches locais e remotas.
> Complementa o [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md) (seção 3.2, Wizard, e 3.7, Fila de aprovação). Onde houver conflito com as **decisões da PO de 09/11/2026**, valem as decisões da PO.

---

## 0. Resumo (veredito)

**É viável, mas não dá para ligar tudo de uma vez.**

| O quê | Situação | Pode integrar já? |
|---|---|---|
| Criar reserva (`POST`) | Backend pronto | ✅ Sim, com adaptações (turma, PAP e grupos, ver §3) |
| Aprovar / rejeitar / cancelar (`PATCH`) | Backend pronto | ✅ Sim |
| Ver uma reserva (`GET /:id`) | Pronto, mas sem horários, nome do lab e nome do docente | 🟡 Parcial |
| "Minhas reservas" do Docente (painel e histórico) | **Não existe** no #14 (existe no PR #44, ver §2) | ❌ Bloqueado |
| Fila de pendentes do Técnico | `GET /` existe, mas sem filtro, sem JOIN e sem horários | 🟡 Parcial |
| Disponibilidade do laboratório (calendário e timeline do Wizard) | **Não existe** | ❌ Bloqueado |
| Turmas (passo 1 do Wizard) | Tabela `turmas` **não existe** | 🟡 Ponte possível (§3) |
| PAP como arquivo (decisão da PO) | Backend espera `{ codigo, descricao }` | 🟡 Precisa de decisão (§3) |

**A tela de agendamento (Wizard "Agendar Lab") ainda não existe no front.** As peças estão espalhadas em 4 branches não mergeadas (§1). O Wizard entra neste plano como Fase 3.

---

## 1. Varredura das branches

### 1.1 Branches com trabalho e situação atual (atualizado em 10/11/2026)

| Branch | Onde está | Situação / PR | O que tem | Relevância para reservas |
|---|---|---|---|---|
| `feat/reserva-regras` | local + remota | ✅ **Mergeado (PR #53)** | Mocks e APIs de `area`, `turma`, `laboratorio` e **disponibilidade** (mês e dia); `regras.js` com `diaPermitido`, `gerarBlocos`, `temConflito`, `fracionar`, `validarReserva` + 282 testes | ⭐ Base de regras e disponibilidade |
| `feat/ui-timepicker-switch` | local + remota | ✅ **Mergeado (PR #52)** | `TimeRangePicker` (com rolagem de roda e múltiplos horários) e `Switch` (U13, U16) | ⭐ Seletor de horários do Wizard |
| `feat/gestao-usuarios` | local + remota | ✅ **Mergeado (PR #54)** | Gestão de usuários da Coordenação + `http.js` (`get`, `put`, `del`) + `ConfirmDialog` | ⭐ Infra de requisições e diálogos |
| `docs/decisoes-wizard` | local + remota | ✅ **Mergeado (PR #51)** | Decisões da PO no `PLANO_SUBTASKS_TELAS.md` | ⭐ Especificação oficial |
| `refactor/reservas-handler-central` | local + remota | ✅ **Mergeado (PR #56)** | Erros 500 e operacionais de reservas delegados ao handler central de erros | ⭐ Estabilidade e tratamento padronizado |
| `feat/usuarios-perfis-v2` | local + remota | ✅ **Mergeado (PR #58)** | Perfis e permissões RBAC de usuários alinhados no backend com testes Jest | ⭐ Controle de acesso de perfis |
| `feat/ui-file-upload` | local + remota | 🟡 **Em PR #57 (Aberto)** | Componente `FileUpload` (U17) acessível com drag and drop para anexos de PAP | ⭐ Obrigatório no passo de Saúde |
| `feat/ui-stepper-calendar` | local + remota | 🟡 **Em PR #55 (Aberto)** | `Stepper` e `Calendar` mensal acessível (U5, U12) | ⭐ Passos e calendário do Wizard |
| `feat/wizard-casca` | local + remota | 🟡 **Em PR #59 (Aberto)** | Casca e fluxo completo do Wizard (W1–W9) com Turma, Lab/PAP, Data/Horário e Revisão | ⭐ Fluxo principal de agendamento |
| `docs/backlog-backend-figma` | remota | 🟡 **Em PR #45 (Aberto)** | `BACKLOG_BACKEND.md` | Média. Lista campos e rotas futuras |
| `feat/laboratorios-reativacao` | remota | ✅ **Mergeado (PR #15)** | `PATCH /api/laboratorios/:id/reativar` e erros 500 pelo handler central | Concluído |

### 1.2 Limpeza sugerida

Todas as outras branches locais marcadas como `[gone]` já foram mergeadas e podem ser apagadas. Os worktrees estão limpos (sem alteração pendente).

```bash
git branch -d docs/atualiza-planos docs/guia-execucao-local docs/guia-tela-intro docs/subtasks-telas feat/-telas-de-cadastro feat/T17-modelagem-banco feat/dashboard-base feat/dashboard-painel feat/painel-tecnico feat/reservation feat/ui-button-textarea feat/ui-modal-toast fix/ajustes-pr-8 fix/painel-docente-review fix/usuarios-auth intro-tela backend-develop-training
```

`backend-develop` e `feature/prototype-dashboard` têm commits fora da `develop`; só apague com `-D` se tiver certeza de que não quer mais.

---

## 2. 🔴 Decisão urgente: dois módulos de reservas no backend

O PR #14 (mergeado) e o PR #44 (aberto) implementam reservas **em paralelo**, com arquivos, rotas e regras diferentes:

| | PR #14 (na `develop`) | PR #44 (aberto) |
|---|---|---|
| Rota base | `/api/reservations` | `/api/reservas` |
| Arquivos | `reservationController/Model/Routes/Services.js` | `reservaController/Model/Routes/Services.js` |
| Criar | Docente, Técnico e Coordenação; vários horários; grupos em sequência automática | Só Docente; `hora_inicio` + datas; grupos em blocos de 50 min |
| Listar do Docente | ❌ | ✅ `GET /mine?periodo=` com JOIN (docente, lab, área, blocos, PAP) |
| Pendentes | `GET /` (tudo, sem JOIN) | ✅ `GET /pendentes` com JOIN |
| Decidir | `PATCH /:id/approve` e `/:id/reject` (revalida conflito) | `POST /:id/decisao` |
| Cancelar | ✅ `PATCH /:id/cancel` | ❌ |
| Extra | — | Status ao vivo e relatórios |

Se o #44 for mergeado como está, a API fica com **duas formas de criar e decidir reservas**, com regras diferentes.

**Recomendação:** o #14 é a base (validação mais completa, transação com `FOR UPDATE`, revalidação de conflito na aprovação e mais testes). Pedir à Geovana para **rebasear o #44 sobre a `develop`** e:
1. Remover do #44 o `POST /` e o `POST /:id/decisao`.
2. Levar as **leituras** do #44 (`/mine`, `/pendentes` com JOIN, status ao vivo, relatórios) para o módulo `reservation*` do #14, na rota `/api/reservations`.

No front, **a rota oficial passa a ser `/api/reservations`**. Os comentários em `reservaApi.js` que dizem `/api/reservas` devem ser corrigidos.

---

## 3. Contrato do PR #14 × o que o front precisa

### 3.1 O que o backend aceita hoje

```js
// POST /api/reservations   (DOCENTE, TECNICO, COORDENACAO)
{
  laboratorio_id: 3,
  curso: 'Enfermagem',            // obrigatório em todas as áreas
  disciplina: 'Semiologia',       // obrigatória em Saúde
  qtd_alunos: 70,                 // obrigatório, 1..65535
  observacao: null,
  pap: { codigo: 'X', descricao: null },   // obrigatório em Saúde
  horarios: [{ data: '2026-11-20', hora_inicio: '13:00', hora_fim: '14:40' }]
}
// 201 → { message, data: { ...reserva, area, horarios: [{ data, hora_inicio, hora_fim, grupo, qtd_alunos }] } }
// 400 regra violada · 404 lab não existe · 409 lab inativo ou duplicado
```

`PATCH /:id/approve` e `/:id/reject` aceitam `{ justificativa }` opcional (até 2000 caracteres). Aprovar revalida conflito com reservas aprovadas (`409`). `PATCH /:id/cancel`: o Docente cancela só as próprias, e só `PENDENTE` ou `APROVADA`.

### 3.2 Divergências entre backend, front e decisões da PO

| # | Tema | Backend (#14) | Front / PO | Impacto | Proposta |
|---|---|---|---|---|---|
| D1 | **Grupos (fracionamento)** | Calcula `ceil(qtd/35)` grupos e os coloca **em sequência automática**, com 5 min entre eles. **Ignora** o `grupo` enviado: se o front mandar 1 horário por grupo, cada um vira N grupos (duplica) | PO (Q-W10): **o Docente escolhe o horário de cada grupo** | 🔴 Bloqueia o passo 3b como especificado | **Backend:** quando os horários vierem com `grupo`, usar como estão (sem fracionar de novo), validando buffer e lotação. **Decidido (10/11):** o front sugere a sequência automática e o Docente pode mudar cada grupo. **Ponte até o backend mudar:** se o Docente manteve a sequência sugerida, o front manda 1 horário (o do grupo 1); se mudou algum grupo, o envio real espera o B4 |
| D2 | **PAP** | Objeto `{ codigo, descricao }` | PO (Q-W1, Q-W12): **arquivo** JPG/PNG/PDF até 5 MB | 🔴 Bloqueia Saúde com PAP real | **Backend:** upload multipart (`POST /api/reservations` multipart, ou rota separada `POST /api/reservations/:id/pap`) e rota autenticada para ver o arquivo. **Decidido (10/11):** arquivo obrigatório + campo opcional "Código ou título da PAP". **Ponte até o upload existir:** o front manda `pap: { codigo }` com o código digitado (obrigatório no envio real enquanto não houver upload) |
| D3 | **Turma** | Não há `turmas` nem `turma_id`; recebe `curso`, `disciplina`, `qtd_alunos` soltos | PO (Q-W2): passo 1 lista as turmas cadastradas | 🟡 Não bloqueia | **Ponte:** o front continua com o mock de turmas e envia `curso`, `disciplina` e `qtd_alunos` da turma escolhida. Quando existir `turmas`, troca por `turma_id` dentro de `criarReserva` |
| D4 | **Quantidade de alunos** | `qtd_alunos` obrigatório | PO (Q-W11): o pedido **não tem campo** de quantidade | 🟢 Resolvido pela ponte do D3 | Enviar `turma.qtd_alunos` |
| D5 | **Antecedência máxima em TI** | Seed com `antecedencia_max_dias = NULL` (sem limite) | PO (Q-W9): 15 dias também em TI | 🟢 Front é mais restritivo, não quebra | **Backend:** ajustar o seed de TI para 15 |
| D6 | **Bloco de 50 min (Saúde)** | `duracao_bloco_min` não é lido nem validado | Front anda em blocos de 50 min | 🟢 Front garante | **Backend:** validar (evita pedido fora do bloco por API) |
| D7 | **Conflito na criação** | Só checa conflito **ao aprovar**; na criação o Docente consegue pedir um horário já aprovado para outro | Front espera erro já no envio | 🟡 Experiência ruim | **Backend:** checar conflito com `APROVADA` no `POST` e responder `409`. Front checa antes pela disponibilidade |
| D8 | **Justificativa na rejeição** | Opcional | Plano: obrigatória | 🟢 | Front exige; backend pode exigir depois |
| D9 | **Código do agendamento** | Não existe `reservas.codigo` | Card e sucesso mostram código | 🟢 | Front mostra `#id` até existir |
| D10 | **Códigos de erro** | `400` e `409` | Plano de telas fala em `422` | 🟢 | Mocks do front passam a usar `400`/`409`, iguais ao backend |
| D11 | **Fuso horário** | `luxon` com `zone: 'local'`; nenhum `TZ` configurado | 72 h contadas no horário de Sergipe | 🟡 Pode errar 3 h em container UTC | Definir `TZ=America/Maceio` no backend/Docker |
| D12 | **Técnico só da sua área** | Aprova qualquer reserva | PO (Q-Q1): só a área dele | 🟡 | **Backend:** filtrar e checar `usuarios.area_id` em listar/aprovar/rejeitar |

### 3.3 Rotas que faltam no backend (ordem de prioridade)

| Prioridade | Rota | Para qual tela | Observação |
|:---:|---|---|---|
| 1 | `GET /api/reservations/mine?periodo=proximas\|historico` | Painel do Docente, Histórico | Portar do #44. Uma linha por bloco, com `laboratorio_nome`, `area`, `docente_nome`, `pap` |
| 1 | `GET /api/laboratorios/:id/disponibilidade?mes=AAAA-MM` e `?data=AAAA-MM-DD` | Wizard passo 3 (esferas e timeline) | Formato já definido no mock de `feat/reserva-regras`. Contar só blocos `ativo = 1` (aprovados), e decidir se pendentes aparecem |
| 2 | `GET /api/reservations?status=&area=&laboratorio_id=&data=` com JOIN e `horarios[]` | Fila de aprovação | Técnico vê só a própria área (D12) |
| 2 | `GET /api/reservations/:id` devolvendo `horarios[]`, nomes e PAP | Ver detalhes, modal de decisão | Hoje devolve só `reservas.*` + `area` |
| 3 | Upload e visualização da PAP | Wizard passo 2, fila | D2 |
| 3 | `turmas` + `GET /api/turmas/minhas` | Wizard passo 1 | D3 |

---

## 4. Estado do front na `develop`

- `entities/reserva/api/reservaApi.js`: `getMinhasReservas`, `getHistorico`, `getReservasPendentes`, **só com mock** (não olham `env.useMocks`).
- `entities/reserva/ui/ReservaCard.jsx` e `model/labels.js`: card e rótulos de status prontos. O card espera **uma linha por bloco** (`data`, `hora_inicio`, `hora_fim`, `laboratorio: { id, nome, area_codigo }`, `docente_nome`, `codigo`).
- `shared/api/http.js`: **só `post`** (o `get`, `put` e `del` estão em `feat/gestao-usuarios`). Falta `patch`.
- `shared/config/env.js`: `VITE_USE_MOCKS=false` liga o backend real, mas só login e registro respeitam a flag hoje.
- `pages/painel-docente`: o card **"+ Agendar Lab"** abre um **modal placeholder**. Não há Wizard.
- Não há `Stepper`, `Calendar`, `TimeRangePicker`, `FileUpload` nem fila de aprovação na `develop`.

---

## 5. Plano de implementação

### Fase 0 — Juntar as peças na `develop` (front, 1 dia)

| # | Tarefa | Branch | Observação |
|---|---|---|---|
| F0.1 | Push de `feat/ui-timepicker-switch` e `docs/decisoes-wizard` e abrir os PRs | locais | Estão só na sua máquina |
| F0.2 | Atualizar com a `develop` e mergear, nesta ordem: `docs/decisoes-wizard` → `feat/gestao-usuarios` (traz o `http.js`) → `feat/ui-stepper-calendar` → `feat/ui-timepicker-switch` → `feat/reserva-regras` | todas estão 8 commits atrás | Possíveis conflitos: `entities/laboratorio/api/laboratorioApi.js` e `laboratorios.mock.js` (reserva-regras × develop), `shared/api/index.js` (gestao-usuarios) |
| F0.3 | Apagar as branches `[gone]` (§1.2) | — | — |

### Fase 1 — Alinhar o backend (time do backend, em paralelo com as fases 2 e 3)

| # | Tarefa | Bloqueia |
|---|---|---|
| B1 | Resolver #14 × #44 (§2) | Tudo que lista reservas |
| B2 | `GET /mine` e `GET /:id` completos (§3.3, prioridade 1 e 2) | Fase 4 |
| B3 | Rota de disponibilidade (mês e dia) | Passo 3 do Wizard com dados reais |
| B4 | Grupos com horário escolhido (D1) | Passo 3b como a PO pediu |
| B5 | Conflito no `POST` (D7), seed de TI (D5), bloco de 50 min (D6), `TZ` (D11) | — |
| B6 | Listagem filtrada + área do Técnico (D12) | Fila de aprovação real |
| B7 | PAP como arquivo (D2) e tabela `turmas` (D3) | Saúde com PAP real; passo 1 real |

Os itens B1, B2, B3 e B4 viram issues para o backend; os outros podem entrar no `BACKLOG_BACKEND.md` (PR #45).

### Fase 2 — Camada de integração no front (pode começar logo após a Fase 0)

Regra: **a tela nunca sabe se está em mock ou no backend.** Cada função da `entities/*/api` decide pela `env.useMocks`, e um adaptador converte a resposta do backend para o formato que as telas já usam.

| # | Tarefa | Entrega |
|---|---|---|
| I1 | `http.js`: adicionar `patch(path, body)` | Com teste |
| I2 | `entities/reserva/model/adapters.js`: `reservaFromApi(row)` e `blocosToCards(reserva)` (uma reserva com N horários vira N cards), `payloadFromRascunho(rascunho, turma, area)` | Funções puras com testes |
| I3 | `reservaApi.js`: `criarReserva`, `getReserva(id)`, `cancelarReserva(id)`, `aprovarReserva(id, justificativa)`, `rejeitarReserva(id, justificativa)` com `if (env.useMocks)` → mock, senão `/api/reservations` | Escrita já funciona com o backend real |
| I4 | `getMinhasReservas`, `getHistorico`, `getReservasPendentes` passam pela flag; no modo real, chamam as rotas de B2/B6 assim que existirem (até lá, o modo real responde com erro claro "ainda não disponível") | Painel pronto para virar a chave |
| I5 | `disponibilidadeApi.js`, `areaApi.js`, `laboratorioApi.js` com a flag. `GET /api/areas` e `GET /api/laboratorios?area_id=` **já existem** | Passo 2 do Wizard com dados reais |
| I6 | Mocks passam a responder `400`/`409` com as mesmas mensagens do backend (D10) | A tela trata os mesmos erros nos dois modos |
| I7 | Teste de contrato: os casos de `fracionar`/`gerarBlocos` do front e de `createReservationBlocks` do backend devem dar o mesmo resultado (ex.: 70 alunos, 13:00–14:40 → grupo 2 às 14:45) | Evita o front mostrar um horário e o backend gravar outro |

Montagem do corpo do `POST` a partir do rascunho do Wizard:

```js
{
  laboratorio_id: rascunho.laboratorio.id,
  curso: turma.curso,
  disciplina: turma.disciplina,
  qtd_alunos: turma.qtd_alunos,          // D4: vem da turma, não da tela
  observacao: rascunho.observacao || null,
  pap: area.codigo === 'SAUDE' ? papParaApi(rascunho.pap) : null,   // D2
  horarios: rascunho.horarios,           // ponte D1: só o do grupo 1
}
```

### Fase 3 — Tela de agendamento: Wizard "Agendar Lab" (front)

Especificação completa no `PLANO_SUBTASKS_TELAS.md` (seção 3.2, branch `docs/decisoes-wizard`). Situação de cada peça:

| # | Subtask | Situação | Onde |
|---|---|:---:|---|
| U3 | `Modal` | ✅ | `develop` |
| U5 / U12 | `Stepper` / `Calendar` | ✅ | `feat/ui-stepper-calendar` |
| U13 | `TimeRangePicker` | ✅ | `feat/ui-timepicker-switch` (só local) |
| U17 | `FileUpload` (PAP) | ❌ | — |
| W2 | Mocks de áreas, turmas, laboratório | ✅ | `feat/reserva-regras` |
| W5 | Disponibilidade + `regras.js` com testes | ✅ | `feat/reserva-regras` |
| W1 | Casca: `features/agendar-lab`, `Modal` + `Stepper` (4 barras), `useReducer` do rascunho | ❌ | Substitui o placeholder do painel do Docente |
| W3 | Passo 1 — Turma | ❌ | Usa `getMinhasTurmas` (mock até B7) |
| W4 | Passo 2 — Laboratório + PAP (Saúde) | ❌ | `getAreas` e `getLaboratorios` já reais (I5) |
| W6 | Passo 3a — Data (esferas por turno) | ❌ | Mock até B3 |
| W7 | Passo 3b — Horário por grupo + timeline | ❌ | Mock até B3; ponte D1 até B4 |
| W8 | Passo 4 — Revisão, envio e sucesso | ❌ | `criarReserva` real (I3) |
| W9 | Testes do fluxo | ❌ | — |

Ordem com duas pessoas: **P1:** W1 → W3 → W4 (+ U17) → W8 · **P2:** I1 → I2 → I3 → W6 → W7 → W9.

Assim que W8 estiver pronto, **o Docente já cria reservas reais** (com `VITE_USE_MOCKS=false`), mesmo que calendário e timeline ainda usem mock de disponibilidade.

### Fase 4 — Ligar as listas (depende de B2 e B6)

| # | Tarefa |
|---|---|
| L1 | Painel do Docente e Histórico com `GET /mine` (via I4); botão **Cancelar** no detalhe da reserva (`ConfirmDialog` + `PATCH /:id/cancel`) |
| L2 | Fila de aprovação (Q1–Q4 do plano de telas): lista com `GET /api/reservations?status=PENDENTE`, modal com Aprovar / Rejeitar (justificativa obrigatória), tratamento do `409` de conflito |
| L3 | Ver detalhes (V1/V2) com `GET /:id` |
| L4 | Novo card "Pendente" aparece no carrossel depois do envio (recarregar a lista) |

### Fase 5 — Virar a chave

- Testar de ponta a ponta com `VITE_USE_MOCKS=false`: Docente cria (TI e Saúde) → Técnico vê na fila → aprova → aparece aprovada no painel do Docente → Docente cancela.
- Casos de erro: menos de 72 h, além de 15 dias, conflito na aprovação, laboratório inativo, sem token (401), Docente abrindo reserva de outro (403).
- Atualizar `COMO_RODAR.md` com o passo da flag e os usuários de teste.

---

## 6. Perguntas para a PO / time

**Respondidas pelo líder do front em 10/11/2026:**

1. ✅ **D1:** os dois. O sistema sugere a sequência automática e o Docente pode mudar o horário de cada grupo. O backend deve aceitar `horarios[]` com `grupo` explícito (B4) e, quando vier um horário sem `grupo`, manter a sequência automática de hoje.
2. ✅ **D2:** arquivo obrigatório + campo opcional "Código ou título da PAP". O backend guarda o arquivo (B7) e o código opcional.
3. ✅ Pedidos **pendentes contam como ocupados** na disponibilidade e aparecem como "Em análise" na timeline. A rota de disponibilidade (B3) conta `PENDENTE` e `APROVADA`.
4. ✅ **#14 é a base.** O #44 é rebaseado: remove `POST /` e `POST /:id/decisao` e porta as leituras para `/api/reservations` (seção 2).

**Também decidido (10/11):**
- A aprovação vale para o pedido inteiro.
- O Docente cancela pendente a qualquer momento e aprovado até 24 h antes. O backend deve checar esse prazo no `PATCH /:id/cancel`.
- O backend gera `reservas.codigo` curto (`SAU-2026-00042`, `TI-2026-00043`); até lá, o front mostra `#id` (D9).

---

## 7. Arquivos que vão gerar conflito

| Arquivo | Quem mexe | Como evitar |
|---|---|---|
| `entities/reserva/api/reservaApi.js` | I3, I4, W8, L1, L2 | Uma função nova por PR; não reformatar |
| `entities/reserva/index.js` | reserva-regras, I2, I3 | Mergear `feat/reserva-regras` antes de começar a Fase 2 |
| `shared/api/http.js` | gestao-usuarios, I1 | Mergear `feat/gestao-usuarios` antes do I1 |
| `pages/painel-docente/PainelDocentePage.jsx` | W1, L1, L4 | W1 só troca o placeholder pelo `<AgendarLabModal>` |
| `backend/src/app.js` e `reservation*` | #44, B2–B6 | Resolver o §2 antes de qualquer rota nova |
