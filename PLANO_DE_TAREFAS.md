# 📋 Plano Unificado de Tarefas, Escalonamento e Evolução — SERLabs

Documento centralizado com **todas as tarefas em aberto** do SERLabs (novas features, pendências de produção, pós-MVP, melhorias técnicas e o **plano de escalonamento e arquitetura multi-unidade/multi-instituição**).

> **Como usar para delegar:** cada tarefa tem um número único (`#1`, `#2`, ...), escopo (Backend, Frontend, Banco, Infra), tamanho estimado (**P** até meio dia · **M** 1–2 dias · **G** 3+ dias) e dependências.
> **Fluxo de trabalho:** siga o [`ONBOARDING.md`](./ONBOARDING.md) — **uma tarefa, uma branch a partir da `develop`, um PR** — e rode `npm run verify` na raiz antes de concluir.
> **Documentos relacionados:** [`BACKLOG_BACKEND.md`](./BACKLOG_BACKEND.md) · [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md) · [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md) · [`TESTES.md`](./TESTES.md).

---

## Parte 1 — Análise Urgente: Escalonamento e Arquitetura Multi-Unidade (Brasil)

### 1.1 Diagnóstico atual: o sistema já é escalável?

**Resumo:** A base tem **bons fundamentos para escalar horizontalmente como instância única**, mas **ainda não está pronta para multi-instituição / multi-unidade** nem para operação nacional sem adaptações estruturais.

#### O que já está bem encaminhado para escala

- **API stateless:** autenticação via JWT ([`backend/src/middlewares/authMiddleware.js`](./backend/src/middlewares/authMiddleware.js)), sem estado de sessão em memória no Node.js.
- **Uploads sem disco local:** `multer` configurado com `memoryStorage()` em [`laboratorioRoutes.js`](./backend/src/routes/laboratorioRoutes.js) e [`reservationRoutes.js`](./backend/src/routes/reservationRoutes.js), sem dependência de pasta local entre réplicas.
- **Pool de conexões e transações:** [`backend/src/config/db.js`](./backend/src/config/db.js) usa `mysql2/promise` com `createPool` e `withTransaction`.
- **Outbox de e-mails concorrente:** a tabela `notification_outbox` ([`schema.sql`](./backend/db/schema.sql)) possui `status`, `available_at` e `idempotency_key`, evitando envio duplicado entre processos.
- **Frontend desacoplado (SPA):** React 19 + Vite em FSD, servível por qualquer CDN/Nginx independentemente da API.

#### Gargalos técnicos para escalar em produção

1. **Fuso horário fixo no código (`America/Maceio`):** [`env.js`](./backend/src/config/env.js) fixa `TZ=America/Maceio`, e diversos serviços/models (`laboratorioController.js`, `laboratorioServices.js`, `relatorioServices.js`, `reservationModel.js`, `reservaBlocoModel.js`, `lgpdModel.js`) passam `'America/Maceio'` diretamente ao Luxon. Para operar no Brasil inteiro (ex.: Brasília `-03:00`, Manaus `-04:00`, Rio Branco `-05:00`, Noronha `-02:00`), o fuso precisa ser atributo da **unidade**, não constante global.
2. **Worker de notificações acoplado ao servidor HTTP:** [`server.js`](./backend/src/server.js) chama `iniciarNotificacoes()` no mesmo processo do Express. Em múltiplas réplicas ou containers efêmeros, o ideal é poder separar o worker por variável de ambiente (ex.: `RUN_NOTIFICATIONS_WORKER=false` na API e `true` num processo worker dedicado).
3. **Blobs grandes no MySQL (`LONGBLOB`):** `paps.conteudo` (até 5 MB) e `laboratorios.foto_blob` ficam gravados no banco. Com dezenas de unidades e milhares de reservas, isso infla backups, replicação e uso de RAM/I/O do MySQL. O ideal em escala é mover arquivos binários para Object Storage (S3/R2/GCS) e guardar apenas a chave/URL no banco.
4. **Hardening de API ausente:** [`app.js`](./backend/src/app.js) usa `cors()` totalmente aberto e não possui rate limiting (especialmente em `/login` e `/esqueci-senha`) nem endpoint `/health` estruturado (que valide conexão com o MySQL) para load balancers.

---

### 1.2 Diagnóstico Multi-Unidade / Multi-Instituição (Coligadas e Campi)

Hoje o [`schema.sql`](./backend/db/schema.sql) foi modelado para **uma única unidade**. Pontos de acoplamento encontrados:

| Tabela / Módulo               | Estado atual (Single-Unit)                                                            | Impacto em Multi-Unidade                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `instituicoes` / `unidades`   | **Não existem**                                                                       | Não há onde agrupar coligadas/mantenedoras e unidades/campi.                                                                                  |
| `usuarios`                    | `email` e `matricula` são `UNIQUE` globais; `perfil` e `area_id` são únicos por linha | Um mesmo docente/técnico que atue em duas unidades não consegue ter vínculos separados, e não há perfil de **Admin Global / Mantenedora**.    |
| `areas`                       | `codigo ENUM('SAUDE','TI') UNIQUE` global                                             | Regras (`antecedencia_min_horas`, `antecedencia_max_dias`, `lotacao_padrao`, `duracao_bloco_min`, `buffer_min`) não podem variar por unidade. |
| `laboratorios`                | `UNIQUE (area_id, nome)` sem `unidade_id`                                             | Duas unidades diferentes não podem ter um laboratório chamado `"Anatomia 1"`.                                                                 |
| `equipamentos`                | `patrimonio` `UNIQUE` global                                                          | Patrimônios podem colidir entre instituições diferentes (ou precisar de unicidade por instituição/unidade).                                   |
| `turmas`                      | Vinculada apenas a `docente_id`, sem `unidade_id`                                     | Turmas de um docente não ficam separadas por unidade.                                                                                         |
| `reservas` / `reserva_blocos` | `codigo` (`SAU-2026-00042`) sem `unidade_id`; sem prefixo de unidade                  | O código não identifica a unidade e todas as consultas misturam dados caso haja mais de uma unidade no mesmo banco.                           |
| Relatórios / Painel ao vivo   | Agregam todos os laboratórios e reservas do banco                                     | Sem filtro/isolamento por `unidade_id`, uma unidade veria dados da outra.                                                                     |

#### Estratégia recomendada: Multi-Tenancy Lógico com Hierarquia `Instituição (Coligada) → Unidade`

Em vez de manter dezenas de bancos/deploys separados (custo alto de manutenção), a recomendação é **banco compartilhado com isolamento por tenant (`instituicao_id` + `unidade_id`)**:

- **`instituicoes`** (ou `coligadas`): `id`, `nome`, `slug` (ou código), `cnpj`, `dominio_email`, `ativo`.
- **`unidades`**: `id`, `instituicao_id` (FK), `codigo` (ex.: `AJU`, `SSA`, `SP1`), `nome`, `cidade`, `uf`, `timezone` (ex.: `America/Maceio`, `America/Sao_Paulo`), `ativo`.
- **Vínculo de usuário (`usuario_unidades`):** permite que um usuário pertença a uma ou mais unidades (com `perfil` e `area_id` por unidade, além de um eventual perfil `ADMIN_GLOBAL` / `MANTENEDORA` para gerenciar unidades).
- **Escopo por `unidade_id`:** presente em `areas` (ou `unidade_area_regras`), `laboratorios`, `turmas`, `reservas`, `reserva_blocos`, `notificacoes` e `solicitacoes_troca`.

---

## Parte 2 — Lista Unificada de Tarefas para Delegação

### Frente 1 — Escalonamento & Multi-Unidade _(Prioridade Urgente)_

|   #    | Tarefa                                                            | Escopo          | Tam. | Depende de | Entrega / Critério de pronto                                                                                                                                                                                                                                                                      |
| :----: | ----------------------------------------------------------------- | --------------- | :--: | :--------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **#1** | ✅ **Parametrizar fuso horário (`timezone`) fora do código**      | Backend         |  M   |     —      | **(Concluído)** Removido `'America/Maceio'` hardcoded dos controllers/services/models, centralizando em `backend/src/config/timezone.js` que recebe a timezone da unidade (com fallback para `process.env.TZ`).                                                                                   |
| **#2** | ✅ **Preparar infraestrutura de escala da API**                   | Backend / Infra |  M   |     —      | **(Concluído)** Adicionado endpoint `/api/health` (testando MySQL `SELECT 1`), `cors()` configurável via env (`CORS_ORIGIN`) e flag `RUN_NOTIFICATIONS_WORKER` para separar o worker do processo HTTP.                                                                                            |
| **#3** | ✅ **Modelagem Multi-Instituição e Multi-Unidade (Migrations)**   | Banco           |  G   |     —      | **(Concluído)** Criadas tabelas `instituicoes`, `unidades` e `usuario_unidades`; adicionado `unidade_id` em `usuarios`, `laboratorios`, `turmas` e `reservas`; ajustada constraint `UNIQUE (unidade_id, area_id, nome)` em `laboratorios` e migration `2026-11-23_multi_unidade_instituicao.sql`. |
| **#4** | ✅ **Isolamento de Tenant no Backend (`authMiddleware`)**         | Backend         |  G   |     #3     | **(Concluído)** Incluídos `instituicao_id` e `unidade_id` no fluxo de login/JWT, suporte a `X-Unidade-Id` para usuários multi-unidade, rotas `/api/unidades` e `/api/unidades/minhas` e filtros por `unidade_id` nas queries de domínio.                                                          |
| **#5** | ✅ **Adaptação do Frontend para Multi-Unidade**                   | Frontend        |  M   |     #4     | **(Concluído)** Armazenamento da unidade ativa na sessão, envio automático de `X-Unidade-Id` em `shared/api/http.js` e seletor/indicador de unidade no Header (`AppShell`) com recarregamento limpo das telas.                                                                                    |
| **#6** | **Migração de Blobs (`PAP` e fotos) para Object Storage (S3/R2)** | Backend / Infra |  G   |     —      | Abstrair `storageService` para gravar/ler arquivos em bucket S3-compatível em vez de `LONGBLOB` no MySQL, mantendo compatibilidade na transição.                                                                                                                                                  |

---

### Frente 2 — Novas Features Solicitadas

|   #    | Tarefa                                                       | Escopo             | Tam. | Depende de | Entrega / Critério de pronto                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :----: | ------------------------------------------------------------ | ------------------ | :--: | :--------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **#7** | ✅ **Módulo de Troca de Horários — Regras, Banco e Backend** | Banco + Backend    |  G   |     —      | **(Concluído)** Regras de 24/11/2026: troca mútua no mesmo laboratório ou cessão, sem aval do Técnico, só fora das 72 h (depois expira). Tabela `solicitacoes_troca`, rotas `/api/trocas` e testes de unidade, API e integração. Escopo original: definir regras (antecedência 72h, necessidade ou não de aval técnico, troca simples vs. troca mútua de agendamentos); criar migration `solicitacoes_troca` e endpoints `POST /api/trocas`, `GET /api/trocas`, `PATCH /api/trocas/:id` (aceitar/recusar) com atualização transacional dos `reserva_blocos` + testes e Swagger. |
| **#8** | **Módulo de Troca de Horários — Frontend**                | Frontend           |  G   |     #7     | Habilitar ação `↻` nos blocos ocupados da timeline do Wizard para solicitar troca (com ou sem oferta de horário próprio em troca) e criar tela/modal de solicitações enviadas e recebidas no sino do header para aceitar, recusar e cancelar.                                                                                                                                                           |
| **#9** | **Relatórios e Exportação CSV por 1, 3 e 6 Meses**           | Backend + Frontend |  M   |     —      | Atualizar [`relatorioServices.js`](./backend/src/services/relatorioServices.js), `relatorioModel.js` e [`relatorioController.js`](./backend/src/controllers/relatorioController.js) para aceitar janela de `1`, `3` ou `6` meses (ajustando capacidade proporcional e nome do CSV); adicionar seletor de período em [`RelatoriosOcupacao.jsx`](./frontend/src/widgets/relatorios-ocupacao/ui/RelatoriosOcupacao.jsx) + testes.                                                                                                                                                  |
|   #    | Tarefa                                                    | Escopo             | Tam. | Depende de | Entrega / Critério de pronto                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| :----: | --------------------------------------------------------- | ------------------ | :--: | :--------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **#7** | **Módulo de Troca de Horários — Regras, Banco e Backend** | Banco + Backend    |  G   |     —      | Definir regras (antecedência 72h, necessidade ou não de aval técnico, troca simples vs. troca mútua de agendamentos); criar migration `solicitacoes_troca` e endpoints `POST /api/trocas`, `GET /api/trocas`, `PATCH /api/trocas/:id` (aceitar/recusar) com atualização transacional dos `reserva_blocos` + testes e Swagger.                                                                                                                                                                                                                                                                                                                  |
| **#8** | **Módulo de Troca de Horários — Frontend**                | Frontend           |  G   |     #7     | Habilitar ação `↻` nos blocos ocupados da timeline do Wizard para solicitar troca (com ou sem oferta de horário próprio em troca) e criar tela/modal de solicitações enviadas e recebidas para aceitar/recusar.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **#9** | ✅ **Relatórios e Exportação CSV por 1, 3 e 6 Meses**     | Backend + Frontend |  M   |     —      | **(Concluído)** `periodo_meses` (1, 3 ou 6) nas três rotas de relatório, janela terminando em `mes_ano`, capacidade proporcional, faixa no nome do CSV e seletor de período na aba Relatórios. Escopo original: atualizar [`relatorioServices.js`](./backend/src/services/relatorioServices.js), `relatorioModel.js` e [`relatorioController.js`](./backend/src/controllers/relatorioController.js) para aceitar janela de `1`, `3` ou `6` meses (ajustando capacidade proporcional e nome do CSV); adicionar seletor de período em [`RelatoriosOcupacao.jsx`](./frontend/src/widgets/relatorios-ocupacao/ui/RelatoriosOcupacao.jsx) + testes. |

---

### Frente 3 — Pendências Técnicas e Pré-Produção (MVP)

|    #    | Tarefa                                                  | Escopo               | Tam. | Depende de | Entrega / Critério de pronto                                                                                                                                                                                 |
| :-----: | ------------------------------------------------------- | -------------------- | :--: | :--------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **#10** | **Vincular `reservas.turma_id` no Banco, API e Wizard** | Banco + Back + Front |  M   |     —      | Migration adicionando `turma_id` em `reservas` (+ atualização do `schema.sql`), ajuste em `POST /api/reservations` e Swagger, e atualização do Wizard para enviar `turma_id` em vez de campos soltos.        |
| **#11** | ~~**Trava para última Coordenação ativa na LGPD**~~ _(Concluída no PR #93)_ | Backend              |  P   |     —      | Impedir em [`lgpdService.js`](./backend/src/services/lgpdService.js) que a última conta `COORDENACAO` ativa se anonimize via `DELETE /api/lgpd/meus-dados`, retornando erro explícito (`409`) e cobrindo com testes. |
| **#12** | **Validação e normalização de e-mail institucional**    | Backend + Frontend   |  P   |     —      | Garantir domínio institucional (configurável por instituição/env) e conversão para minúsculas no cadastro (`POST /api/users`) e importação.                                                                  |
| **#13** | **Estabilizar testes dependentes de horário**           | Testes               |  P   |     —      | Corrigir testes que variam conforme a hora do dia usando data fixa ou `jest.useFakeTimers().setSystemTime(...)` (ver [`TESTES.md`](./TESTES.md)).                                                            |
| **#14** | **Revisão de cores (PO) e textos legais (Jurídico)**    | Produto / Conteúdo   |  P   |     —      | Validar com a PO o degradê `--color-bg-to` e o chip verde de Saúde em [`global.css`](./frontend/src/app/styles/global.css); validar textos de `/termos` e `/privacidade` com o jurídico antes de produção.   |

---

### Frente 4 — Funcionalidades Pós-MVP já Planejadas

|    #    | Tarefa                                                                   | Escopo             | Tam. | Depende de | Entrega / Critério de pronto                                                                                                                         |
| :-----: | ------------------------------------------------------------------------ | ------------------ | :--: | :--------: | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **#15** | ~~**Busca de reserva por código (`GET /api/reservations/codigo/:codigo`)**~~ _(Concluída no PR #93)_ | Backend + Frontend |  P   |     —      | Endpoint para buscar reserva pelo código legível (`SAU-2026-00042`), restringindo Docente às próprias reservas e Técnico à própria área, e busca rápida no front.    |
| **#16** | ~~**Reativar usuário desativado (`PATCH /api/users/:id/reativar`)**~~ _(Concluída no PR #93)_        | Backend + Frontend |  P   |     —      | Rota para `COORDENACAO` reativar conta inativa em [`userRoutes.js`](./backend/src/routes/userRoutes.js) (bloqueando contas anonimizadas pela LGPD) + ação na aba Usuários. |
| **#17** | **Importação de usuários via CSV (`POST /api/users/import`)**            | Backend + Frontend |  M   |    #12     | Upload com `multer` + `csv-parse`, retornando `{ criados, erros: [{ linha, motivo }] }`, e modal de upload/relatório de erros na gestão de usuários. |
| **#18** | **Importação de turmas via CSV (T4)**                                    | Backend + Frontend |  M   |     —      | Rota de upload CSV para turmas + prévia no frontend antes de confirmar (opcional).                                                                   |

---

### Frente 5 — Módulos Adiados / Incompletos e Melhorias de Produto

|    #    | Tarefa                                                                  | Escopo               | Tam. | Depende de | Entrega / Critério de pronto                                                                                                                                                                                                                       |
| :-----: | ----------------------------------------------------------------------- | -------------------- | :--: | :--------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **#19** | **Notificações reais no Header (Sino)**                                 | Banco + Back + Front |  M   |     —      | Tabela `notificacoes`, `GET /api/notificacoes` e `PATCH /api/notificacoes/:id` (lida), conectadas aos eventos de aprovação, rejeição, cancelamento e troca de horário, substituindo o texto fixo do dropdown.                                      |
| **#20** | **Mensagens internas (Chat no Header)**                                 | Banco + Back + Front |  G   |     —      | Definir regras de conversa (Docente ↔ Técnico/Coordenação), criar tabelas e rotas `/api/mensagens` e substituir o dropdown placeholder do header.                                                                                                  |
| **#21** | **CRUD de Equipamentos (Inventário I3)**                                | Backend + Frontend   |  M   |     —      | Rotas `POST/PUT/DELETE /api/equipamentos` (Técnico/Coordenação) e tela de gestão no inventário (hoje é só leitura no detalhe do laboratório).                                                                                                      |
| **#22** | **Tela de Loading animado (`Pag_Loading` — L1–L4) e peças `shared/ui`** | Frontend             |  M   |     —      | Criar `LoadingScreen` animado em CSS (com `prefers-reduced-motion`) ligado ao `Suspense`, além dos componentes pendentes de `shared/ui` (`IconButton`/`Icon`, `Badge`, `SearchField`, `DataTable`, `Menu`/`Popover`) e ilustrações dos cards (O4). |
| **#23** | **Melhorias de Governança e Consistência**                              | Backend              |  M   |     —      | (a) Impedir reserva simultânea do mesmo docente em dois laboratórios no mesmo horário; (b) permitir `PUT /api/users/me` para dados não-sensíveis em `/minha-conta`; (c) trilha de auditoria para ações administrativas críticas.                   |
| **#24** | **Metas do Docente e barra do semestre**                                | Produto / Fullstack  |  —   | Decisão PO | Atualmente em **stand-by** aguardando definição de produto e desenho.                                                                                                                                                                              |

---

## Parte 3 — Sugestão de Divisão Inicial para o Time

Para começar em paralelo sem conflito de arquivos:

- **Pessoa 1 (Urgente / Arquitetura):** **#1** (remover timezone hardcoded) e **#2** (hardening/healthcheck/worker separado), preparando o terreno para **#3** e **#4** (multi-unidade).
- **Pessoa 2 (Feature rápida / Entrega visível):** **#9** (Relatórios e exportação CSV de 1, 3 e 6 meses).
- **Pessoa 3 (Backlog crítico + Qualidade):** **#11** (Trava LGPD da última Coordenação) + **#13** (Estabilizar testes dependentes de horário).
- **Pessoa 4 (Feature grande):** **#7** (Backend e banco do Módulo de Troca de Horários), enquanto o desenho/regras da UI são alinhados para **#8**.
