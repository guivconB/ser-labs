# 🔌 Plano de integração: reservas (backend PR #14) ↔ front-end

> Estudo de 10/11/2026, **atualizado em 12/11/2026** sobre a `develop` em `99932b3` (PRs #63, #64 e #65 já mergeados).
> Complementa o [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md) (seção 3.2, Wizard, e 3.7, Fila de aprovação). Onde houver conflito com as **decisões da PO de 09/11/2026**, valem as decisões da PO.

---

## 0. Resumo (veredito, 12/11/2026)

**O backend de reservas, laboratórios, relatórios e o front-end integrado estão unificados na branch `feat/aprovacoes-e-painel-docente` sobre a `develop`. O modo real (`VITE_USE_MOCKS=false`) e o modo mock funcionam de ponta a ponta.**

| O quê                                                                      | Backend (`develop`)                                                                                                               | Front                                                                                                                                                               |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Criar reserva (`POST /api/reservations`)                                   | ✅ Pronto (PRs #14, #63 e #64): grupos explícitos, blocos de 50 min colados em Saúde, PAP como arquivo (`pap_arquivo`, multipart) | ✅ Pronto (W10 integrado): grupos explícitos (`grupo`, `qtd_alunos`), upload de PAP como arquivo multipart/form-data e validações de horário                        |
| Aprovar / rejeitar / cancelar (`PATCH /:id/approve`, `/reject`, `/cancel`) | ✅ Pronto                                                                                                                         | ✅ Pronto: fila de aprovações com filtro de status, modal de decisão (justificativa obrigatória na rejeição com contador) e cancelamento no detalhe com confirmação |
| "Minhas reservas" do Docente                                               | ✅ `GET /api/reservations/mine?periodo=`                                                                                          | ✅ Pronto: listagem de próximas e histórico (uma linha por bloco) com recarregamento automático                                                                     |
| Fila de pendentes do Técnico / Coordenação                                 | ✅ `GET /api/reservations?status=` (o Técnico só recebe a área dele)                                                              | ✅ Pronto: filtros por status (Pendentes, Aprovadas, Rejeitadas, Canceladas, Todas) e área                                                                          |
| Ver detalhes e baixar a PAP                                                | ✅ `GET /api/reservations/:id` e `/:id/pap`                                                                                       | ✅ Pronto: modal de detalhes com dados da reserva e download da PAP via `getBlob`                                                                                   |
| Disponibilidade (calendário e timeline)                                    | ✅ `GET /api/laboratorios/:id/disponibilidade?mes=` / `?data=`                                                                    | ✅ Pronto: integrado ao backend real com esferas de turnos e status PENDENTE como "Em análise"                                                                      |
| Turmas (passo 1 do Wizard)                                                 | ✅ Tabela `turmas`, `GET /api/turmas/minhas` e CRUD da Coordenação                                                                | ✅ Pronto: integrado ao backend real via `getMinhasTurmas` e `adaptarTurma`                                                                                         |
| Gestão de laboratórios                                                     | ✅ CRUD, desativar (`DELETE`), reativar (`PATCH /:id/reativar`) e equipamentos                                                    | ✅ Pronto na develop (PRs #72 e #73)                                                                                                                                |
| Minha conta                                                                | ✅ `GET /api/users/:id` e `PUT /api/users/me/password`                                                                            | ✅ Pronto na develop (PR #74)                                                                                                                                       |
| Começar / Finalizar aula e Feedback                                        | ❌ Sem tabela nem rota (seção 2 do `BACKLOG_BACKEND.md`)                                                                          | 🟡 Condicionado: no modo real fica oculto/desabilitado (API lança erro claro); no modo mock funciona para demonstração                                              |
| Relatórios de ocupação                                                     | ✅ Pronto (PR #71: `GET /api/relatorios/ocupacao`, `/metricas`, `/exportar`)                                                      | ✅ Pronto: aba Relatórios da Coordenação com gráficos/taxas, horários de pico, métricas e exportação CSV                                                            |
| Dados para testar o modo real                                              | ✅ Seed de homologação atualizado com equipamentos (`npm run db:seed`)                                                            | —                                                                                                                                                                   |

---

## 1. Branches e PRs

Situação em 12/11/2026:

- **PR #68** (`feat/integracao-reservas-fila-aprovacao`): fila de aprovação, painel do Docente com `/mine`, detalhe com cancelamento e download da PAP, turmas e disponibilidade reais, e a interface de Começar/Finalizar aula com feedback (sem backend). Vai ser comparado e combinado com a versão do colega das tarefas de front.
- **PR #67** (`guivconb-feat-relatorios-gestao-laboratorios`): gestão de laboratórios (criar, editar, desativar) e a aba Relatórios. Também vai ser combinado com a versão do colega.
- **Minha conta:** sem PR; o colega das tarefas de front vai entregar.
- **PR #62** (`feat/emails-transacionais`) e **PR #66** (`feat/notificacoes-email-reservas`): os dois tratam de e-mails de reserva. O autor do #62 vai unificar os dois.
- **`feat/seed-homologacao`:** seed de homologação (contas de teste, laboratórios e turmas) e correção dos acentos dos dados iniciais do `schema.sql`.

---

## 2. Dois módulos de reservas: resolvido

O #14 e o #44 implementavam reservas em paralelo (`/api/reservations` e `/api/reservas`). A decisão foi manter o **#14 como base** e levar as leituras (`/mine` e as listagens) para o módulo dele. A parte de usuários do #44 entrou pelos PRs #58 e #61, e o resto foi descartado. Hoje existe **um só módulo**, em `/api/reservations`.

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

| #   | Tema                          | Backend (#14)                                                                                                                                                                                     | Front / PO                                                | Impacto                                  | Proposta                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Grupos (fracionamento)**    | Calcula `ceil(qtd/35)` grupos e os coloca **em sequência automática**, com 5 min entre eles. **Ignora** o `grupo` enviado: se o front mandar 1 horário por grupo, cada um vira N grupos (duplica) | PO (Q-W10): **o Docente escolhe o horário de cada grupo** | 🔴 Bloqueia o passo 3b como especificado | **Backend:** quando os horários vierem com `grupo`, usar como estão (sem fracionar de novo), validando buffer e lotação. **Decidido (10/11):** o front sugere a sequência automática e o Docente pode mudar cada grupo. **Ponte até o backend mudar:** se o Docente manteve a sequência sugerida, o front manda 1 horário (o do grupo 1); se mudou algum grupo, o envio real espera o B4 **✅ Resolvido (PR #63).**        |
| D2  | **PAP**                       | Objeto `{ codigo, descricao }`                                                                                                                                                                    | PO (Q-W1, Q-W12): **arquivo** JPG/PNG/PDF até 5 MB        | 🔴 Bloqueia Saúde com PAP real           | **Backend:** upload multipart (`POST /api/reservations` multipart, ou rota separada `POST /api/reservations/:id/pap`) e rota autenticada para ver o arquivo. **Decidido (10/11):** arquivo obrigatório + campo opcional "Código ou título da PAP". **Ponte até o upload existir:** o front manda `pap: { codigo }` com o código digitado (obrigatório no envio real enquanto não houver upload) **✅ Resolvido (PR #63).** |
| D3  | **Turma**                     | Não há `turmas` nem `turma_id`; recebe `curso`, `disciplina`, `qtd_alunos` soltos                                                                                                                 | PO (Q-W2): passo 1 lista as turmas cadastradas            | 🟡 Não bloqueia                          | **Ponte:** o front continua com o mock de turmas e envia `curso`, `disciplina` e `qtd_alunos` da turma escolhida. Quando existir `turmas`, troca por `turma_id` dentro de `criarReserva` **🟡 Parcial:** tabela e rotas prontas; falta `reservas.turma_id`.                                                                                                                                                                |
| D4  | **Quantidade de alunos**      | `qtd_alunos` obrigatório                                                                                                                                                                          | PO (Q-W11): o pedido **não tem campo** de quantidade      | 🟢 Resolvido pela ponte do D3            | Enviar `turma.qtd_alunos` **✅ Resolvido (a quantidade vem da turma).**                                                                                                                                                                                                                                                                                                                                                    |
| D5  | **Antecedência máxima em TI** | Seed com `antecedencia_max_dias = NULL` (sem limite)                                                                                                                                              | PO (Q-W9): 15 dias também em TI                           | 🟢 Front é mais restritivo, não quebra   | **Backend:** ajustar o seed de TI para 15 **✅ Resolvido (PR #63).**                                                                                                                                                                                                                                                                                                                                                       |
| D6  | **Bloco de 50 min (Saúde)**   | `duracao_bloco_min` não é lido nem validado                                                                                                                                                       | Front anda em blocos de 50 min                            | 🟢 Front garante                         | **Backend:** validar (evita pedido fora do bloco por API) **✅ Resolvido (PR #64).**                                                                                                                                                                                                                                                                                                                                       |
| D7  | **Conflito na criação**       | Só checa conflito **ao aprovar**; na criação o Docente consegue pedir um horário já aprovado para outro                                                                                           | Front espera erro já no envio                             | 🟡 Experiência ruim                      | **Backend:** checar conflito com `APROVADA` no `POST` e responder `409`. Front checa antes pela disponibilidade **✅ Resolvido (PR #63).**                                                                                                                                                                                                                                                                                 |
| D8  | **Justificativa na rejeição** | Opcional                                                                                                                                                                                          | Plano: obrigatória                                        | 🟢                                       | Front exige; backend pode exigir depois **⏳ Pendente.**                                                                                                                                                                                                                                                                                                                                                                   |
| D9  | **Código do agendamento**     | Não existe `reservas.codigo`                                                                                                                                                                      | Card e sucesso mostram código                             | 🟢                                       | Front mostra `#id` até existir **✅ Resolvido (PR #63).**                                                                                                                                                                                                                                                                                                                                                                  |
| D10 | **Códigos de erro**           | `400` e `409`                                                                                                                                                                                     | Plano de telas fala em `422`                              | 🟢                                       | Mocks do front passam a usar `400`/`409`, iguais ao backend                                                                                                                                                                                                                                                                                                                                                                |
| D11 | **Fuso horário**              | `luxon` com `zone: 'local'`; nenhum `TZ` configurado                                                                                                                                              | 72 h contadas no horário de Sergipe                       | 🟡 Pode errar 3 h em container UTC       | Definir `TZ=America/Maceio` no backend/Docker **✅ Resolvido (TZ no `env.js` e no `docker-compose.yml`).**                                                                                                                                                                                                                                                                                                                 |
| D12 | **Técnico só da sua área**    | Aprova qualquer reserva                                                                                                                                                                           | PO (Q-Q1): só a área dele                                 | 🟡                                       | **Backend:** filtrar e checar `usuarios.area_id` em listar/aprovar/rejeitar **✅ Resolvido (PR #63).**                                                                                                                                                                                                                                                                                                                     |

### 3.3 Rotas do backend (situação em 11/11/2026)

> Já existem: `GET /api/reservations/mine`, `GET /api/laboratorios/:id/disponibilidade`, `GET /api/reservations/:id/pap` e `/api/turmas`. Confira no Swagger se as listagens (`GET /api/reservations` e `GET /:id`) já trazem o JOIN com `horarios[]` e os nomes que a tabela abaixo pede.

| Prioridade | Rota                                                                                | Para qual tela                      | Observação                                                                                                                      |
| :--------: | ----------------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
|     1      | `GET /api/reservations/mine?periodo=proximas\|historico`                            | Painel do Docente, Histórico        | Portar do #44. Uma linha por bloco, com `laboratorio_nome`, `area`, `docente_nome`, `pap`                                       |
|     1      | `GET /api/laboratorios/:id/disponibilidade?mes=AAAA-MM` e `?data=AAAA-MM-DD`        | Wizard passo 3 (esferas e timeline) | Formato já definido no mock de `feat/reserva-regras`. Contar só blocos `ativo = 1` (aprovados), e decidir se pendentes aparecem |
|     2      | `GET /api/reservations?status=&area=&laboratorio_id=&data=` com JOIN e `horarios[]` | Fila de aprovação                   | Técnico vê só a própria área (D12)                                                                                              |
|     2      | `GET /api/reservations/:id` devolvendo `horarios[]`, nomes e PAP                    | Ver detalhes, modal de decisão      | Hoje devolve só `reservas.*` + `area`                                                                                           |
|     3      | Upload e visualização da PAP                                                        | Wizard passo 2, fila                | D2                                                                                                                              |
|     3      | `turmas` + `GET /api/turmas/minhas`                                                 | Wizard passo 1                      | D3                                                                                                                              |

---

## 4. Estado do front na `develop`

- `entities/reserva/api/reservaApi.js`: `criarReserva` chama `POST /api/reservations` quando `VITE_USE_MOCKS=false`. `getMinhasReservas`, `getHistorico` e `getReservasPendentes` ainda são **só mock**.
- `disponibilidadeApi` e `turmaApi`: só mock, embora o backend já tenha as rotas.
- `areaApi` e `userApi` já respeitam a flag e usam o backend real.
- `shared/api/http.js`: tem `get`, `post`, `put` e `del`. **Falta `patch`**, necessário para aprovar, rejeitar e cancelar.
- O card `ReservaCard` espera **uma linha por bloco** (`data`, `hora_inicio`, `hora_fim`, `laboratorio: { id, nome, area_codigo }`, `docente_nome`, `codigo`).
- O Wizard "Agendar Lab" está implementado (PR #59). Ainda não há a fila de aprovação.

---

## 5. Plano de implementação

### Fase 0 — Juntar as peças na `develop` (front, 1 dia)

**Situação (11/11/2026):** ✅ concluída. Todos os PRs de componentes, mocks e decisões estão na `develop`.

| #    | Tarefa                                                                                                                                                                                                  | Branch                      | Observação                                                                                                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F0.1 | Push de `feat/ui-timepicker-switch` e `docs/decisoes-wizard` e abrir os PRs                                                                                                                             | locais                      | Estão só na sua máquina                                                                                                                                        |
| F0.2 | Atualizar com a `develop` e mergear, nesta ordem: `docs/decisoes-wizard` → `feat/gestao-usuarios` (traz o `http.js`) → `feat/ui-stepper-calendar` → `feat/ui-timepicker-switch` → `feat/reserva-regras` | todas estão 8 commits atrás | Possíveis conflitos: `entities/laboratorio/api/laboratorioApi.js` e `laboratorios.mock.js` (reserva-regras × develop), `shared/api/index.js` (gestao-usuarios) |
| F0.3 | Apagar as branches já mergeadas                                                                                                                                                                         | —                           | Feito em 11/11/2026                                                                                                                                            |

### Fase 1 — Alinhar o backend (time do backend, em paralelo com as fases 2 e 3)

**Situação (11/11/2026):** ✅ quase toda concluída (PRs #14, #63 e #64): `/mine`, disponibilidade, grupos explícitos, conflito no `POST`, TI com 15 dias, bloco de 50 min, `TZ`, PAP em arquivo e `turmas`. **Pendente:** `reservas.turma_id` e justificativa obrigatória na rejeição (D8).

| #   | Tarefa                                                                     | Bloqueia                          |
| --- | -------------------------------------------------------------------------- | --------------------------------- |
| B1  | Resolver #14 × #44 (§2)                                                    | Tudo que lista reservas           |
| B2  | `GET /mine` e `GET /:id` completos (§3.3, prioridade 1 e 2)                | Fase 4                            |
| B3  | Rota de disponibilidade (mês e dia)                                        | Passo 3 do Wizard com dados reais |
| B4  | Grupos com horário escolhido (D1)                                          | Passo 3b como a PO pediu          |
| B5  | Conflito no `POST` (D7), seed de TI (D5), bloco de 50 min (D6), `TZ` (D11) | —                                 |
| B6  | Listagem filtrada + área do Técnico (D12)                                  | Fila de aprovação real            |
| B7  | PAP como arquivo (D2) e tabela `turmas` (D3)                               | Saúde com PAP real; passo 1 real  |

Os itens B1, B2, B3 e B4 viram issues para o backend; os outros podem entrar no `BACKLOG_BACKEND.md` (PR #45).

### Fase 2 — Camada de integração no front (pode começar logo após a Fase 0)

**Situação (12/11/2026):** 🟡 parcial na `develop`: `criarReserva` já fala com o backend real; as leituras, a disponibilidade e as turmas ainda são só mock, e falta o `patch` no `http.js`. O PR #68 (em revisão) faz I1, I3, I4 e a parte de disponibilidade e turmas de I5. `getLaboratorios` continua mock nos dois PRs.

Regra: **a tela nunca sabe se está em mock ou no backend.** Cada função da `entities/*/api` decide pela `env.useMocks`, e um adaptador converte a resposta do backend para o formato que as telas já usam.

| #   | Tarefa                                                                                                                                                                                                        | Entrega                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| I1  | `http.js`: adicionar `patch(path, body)`                                                                                                                                                                      | Com teste                                                 |
| I2  | `entities/reserva/model/adapters.js`: `reservaFromApi(row)` e `blocosToCards(reserva)` (uma reserva com N horários vira N cards), `payloadFromRascunho(rascunho, turma, area)`                                | Funções puras com testes                                  |
| I3  | `reservaApi.js`: `criarReserva`, `getReserva(id)`, `cancelarReserva(id)`, `aprovarReserva(id, justificativa)`, `rejeitarReserva(id, justificativa)` com `if (env.useMocks)` → mock, senão `/api/reservations` | Escrita já funciona com o backend real                    |
| I4  | `getMinhasReservas`, `getHistorico`, `getReservasPendentes` passam pela flag; no modo real, chamam as rotas de B2/B6 assim que existirem (até lá, o modo real responde com erro claro "ainda não disponível") | Painel pronto para virar a chave                          |
| I5  | `disponibilidadeApi.js`, `areaApi.js`, `laboratorioApi.js` com a flag. `GET /api/areas` e `GET /api/laboratorios?area_id=` **já existem**                                                                     | Passo 2 do Wizard com dados reais                         |
| I6  | Mocks passam a responder `400`/`409` com as mesmas mensagens do backend (D10)                                                                                                                                 | A tela trata os mesmos erros nos dois modos               |
| I7  | Teste de contrato: os casos de `fracionar`/`gerarBlocos` do front e de `createReservationBlocks` do backend devem dar o mesmo resultado (ex.: 70 alunos, 13:00–14:40 → grupo 2 às 14:45)                      | Evita o front mostrar um horário e o backend gravar outro |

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

**Situação (11/11/2026):** ✅ concluída (PR #59, com ajustes de blocos de 50 min no #64).

Especificação completa no `PLANO_SUBTASKS_TELAS.md` (seção 3.2, branch `docs/decisoes-wizard`). Situação de cada peça:

| #        | Subtask                                                                                                                                                              | Situação | Onde                                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | --------------------------------------------------------------------------------------------------------------------------- |
| U3       | `Modal`                                                                                                                                                              |    ✅    | `develop`                                                                                                                   |
| U5 / U12 | `Stepper` / `Calendar`                                                                                                                                               |    ✅    | `develop` (PR #55)                                                                                                          |
| U13      | `TimeRangePicker`                                                                                                                                                    |    ✅    | `develop` (PR #52)                                                                                                          |
| U17      | `FileUpload` (PAP)                                                                                                                                                   |    ✅    | `develop` (PR #57)                                                                                                          |
| W2       | Mocks de áreas, turmas, laboratório                                                                                                                                  |    ✅    | `develop` (PR #53)                                                                                                          |
| W5       | Disponibilidade + `regras.js` com testes                                                                                                                             |    ✅    | `develop` (PR #53)                                                                                                          |
| W1       | Casca: `features/agendar-lab`, `Modal` + `Stepper` (4 barras), `useReducer` do rascunho                                                                              |    ✅    | `develop` (PR #59)                                                                                                          |
| W3       | Passo 1 — Turma                                                                                                                                                      |    ✅    | `develop` (PR #59); turmas reais no PR #68                                                                                  |
| W4       | Passo 2 — Laboratório + PAP (Saúde)                                                                                                                                  |    ✅    | `develop` (PR #59)                                                                                                          |
| W6       | Passo 3a — Data (esferas por turno)                                                                                                                                  |    ✅    | `develop` (PR #59); disponibilidade real no PR #68                                                                          |
| W7       | Passo 3b — Horário por grupo + timeline                                                                                                                              |    ✅    | `develop` (PR #59); disponibilidade real no PR #68                                                                          |
| W8       | Passo 4 — Revisão, envio e sucesso                                                                                                                                   |    ✅    | Concluído: envio integrado com dados do rascunho e tratamento de erros do backend                                           |
| W9       | Testes do fluxo                                                                                                                                                      |    ✅    | `develop` (PR #59)                                                                                                          |
| W10      | Envio completo: grupos explícitos (`horarios[]` com `grupo` e `qtd_alunos`, blocos de 50 min colados em Saúde) e PAP como arquivo (`multipart`, campo `pap_arquivo`) |    ✅    | Concluído na branch `feat/aprovacoes-e-painel-docente`: suporte a upload real de PAP e envio com todos os grupos explícitos |

Com o W10, **o Docente agenda de ponta a ponta com horários por grupo e envio real de PAP**.

### Fase 4 — Ligar as listas (depende de B2 e B6)

**Situação (12/11/2026):** ✅ Concluída na branch `feat/aprovacoes-e-painel-docente`.

| #   | Tarefa                                                                                                                                                                                                                                                        |    Status    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------: |
| L1  | Painel do Docente e Histórico com `GET /mine` (via I4); botão **Cancelar** no detalhe da reserva (`ConfirmDialog` + `PATCH /:id/cancel`)                                                                                                                      | ✅ Concluído |
| L2  | Fila de aprovação (Q1–Q4 do plano de telas): lista com `GET /api/reservations?status=`, filtros (Pendentes, Aprovadas, Rejeitadas, Canceladas, Todas), modal com Aprovar / Rejeitar (justificativa obrigatória com contador), tratamento do `409` de conflito | ✅ Concluído |
| L3  | Ver detalhes (V1/V2) com `GET /:id` (`ReservaDetalhesModal`) e download da PAP                                                                                                                                                                                | ✅ Concluído |
| L4  | Novo card "Pendente" aparece no carrossel depois do envio (recarregar a lista)                                                                                                                                                                                | ✅ Concluído |

Pontos resolvidos:

- `iniciarAula`, `finalizarAula` e `enviarFeedback`: no modo real (`env.useMocks: false`), botões Começar/Finalizar e modal de feedback não aparecem e funções de API lançam erro claro (HTTP 501 / Não implementado). No modo mock continuam disponíveis.
- O `findMine` do backend devolve `bloco_id`, `bloco_qtd_alunos`, `qtd_alunos` total, `curso`, `disciplina` e `pap_codigo`, devidamente testado e documentado no Swagger.

### Fase 5 — Virar a chave e Homologação E2E

**Situação (12/11/2026):** ✅ Pronta para execução e validação contínua.

- Subir o ambiente completo: `docker compose up -d`, `npm run db:seed` e `npm run dev` em `backend/`, e `npm run dev:real` em `frontend/`.
- Roteiro (contas do seed, veja `COMO_RODAR.md`):
  1. Docente (`docente@`) agenda pelo Wizard em TI e em Saúde com PAP em arquivo, inclusive turma fracionada (`BIO020MNA`, 70 alunos em 2 grupos mudando o horário do grupo 2).
  2. Técnico de Saúde (`tecnico@`) vê só os pedidos de Saúde na fila, baixa a PAP, aprova um e rejeita outro com justificativa. Dois pedidos no mesmo horário: aprovar o segundo dá 409.
  3. Técnico de TI (`tecnico.ti@`) vê só TI.
  4. Docente vê o status atualizado, abre o detalhe e cancela (aprovada com menos de 24 h dá 409 com mensagem do backend). Botões Começar/Finalizar não aparecem no modo real.
  5. `docente2@` tenta abrir uma reserva do `docente@` (403).
  6. Coordenação (`coordenacao@`): aba Relatórios com indicadores reais e botão "Exportar CSV".
  7. Repetição dos fluxos essenciais em modo mock (`npm run dev`).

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

| Arquivo                                      | Quem mexe              | Como evitar                                        |
| -------------------------------------------- | ---------------------- | -------------------------------------------------- |
| `entities/reserva/api/reservaApi.js`         | I3, I4, W8, L1, L2     | Uma função nova por PR; não reformatar             |
| `shared/api/http.js`                         | I1 (adicionar `patch`) | Um PR só, pequeno                                  |
| `pages/painel-docente/PainelDocentePage.jsx` | W1, L1, L4             | W1 só troca o placeholder pelo `<AgendarLabModal>` |
