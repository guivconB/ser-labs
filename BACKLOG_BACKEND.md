# 🗂️ Backlog do Backend

O que já foi entregue no backend do SERLabs, o que ainda falta e as decisões de arquitetura já tomadas. Complementa:

- [`PLANO_IMPLEMENTACAO_BACKEND.md`](./PLANO_IMPLEMENTACAO_BACKEND.md): setup inicial (MVC, Docker, Swagger, testes);
- [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md): telas do frontend e o contrato de dados que cada uma espera;
- [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md): lista numerada de tudo o que foi feito e do que falta, com os pedidos do cliente (tarefas #25 a #31) e as pendências levantadas em 02/12/2026 (tarefas #32 a #39);
- [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md): como subir, recriar e migrar o banco.

> Levantamento atualizado em **02/12/2026** sobre a `develop` (PR #107). O contrato exato de cada rota está no Swagger (`/api-docs`). Quando um item for resolvido, marque o checkbox e cite o PR.

---

## 1. Já resolvido (para não refazer)

**Base e segurança**

- [x] **`GET /api/users/:id`** só responde para o próprio usuário ou para a Coordenação (PR #58).
- [x] **Auto-cadastro público removido.** Só a Coordenação cria contas (`POST /api/users`).
- [x] **Troca de senha no primeiro acesso.** `usuarios.must_change_password` e `PUT /api/users/me/password`; enquanto a senha for a temporária, as outras rotas respondem 403 `PASSWORD_CHANGE_REQUIRED`.
- [x] **"Esqueci a senha" por link e e-mails** (PRs #62, #66 e #81): `POST /api/users/esqueci-senha` e `/redefinir-senha`, tabelas `tokens_redefinicao_senha` e `notification_outbox`, e a tela de redefinição no front.
- [x] **Migrations.** A pasta `backend/db/migrations/` é aplicada em ordem sobre um banco já existente (leia o `README.md` dela e faça backup antes). Veja a seção "Migrations" do [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md).
- [x] **Fuso horário.** O `backend/src/config/env.js` fixa `TZ=America/Maceio` por padrão e o `docker-compose.yml` faz o mesmo no MySQL. O utilitário `backend/src/config/timezone.js` resolve dinamicamente o fuso horário da unidade ativa (`unidade.timezone`), com fallback para `process.env.TZ || 'America/Maceio'`.
- [x] **Arquitetura Multi-Instituição e Multi-Unidade (Frente 1 — Tarefas #1 a #5):** tabelas `instituicoes`, `unidades` e `usuario_unidades`, escopo `unidade_id` em `usuarios`, `laboratorios`, `turmas` e `reservas` (migration `2026-11-23_multi_unidade_instituicao.sql`), suporte ao header `X-Unidade-Id`, rotas `GET /api/unidades/minhas` e `GET/POST/PUT /api/unidades`, healthcheck `GET /api/health`, `CORS_ORIGIN` e flag `RUN_NOTIFICATIONS_WORKER`.
- [x] **Seed de homologação** (PR #70): `npm run db:seed` em `backend/`.
- [x] **Reativar usuário desativado** (PR #93): `PATCH /api/users/:id/reativar` (somente `COORDENACAO`), bloqueando contas anonimizadas pela LGPD (`409`), com ação na gestão de usuários.
- [x] **Importação de usuários via CSV** (`POST /api/users/import`, somente `COORDENACAO`): upload em memória (`multer` + `csv-parse`), normalização e validação de e-mail institucional, senha temporária com `must_change_password = TRUE`, resposta `{ criados, erros: [{ linha, motivo }] }` e modal de importação na gestão de usuários.

**Reservas**

- [x] **Código do agendamento** (`reservas.codigo`, único), no formato `SAU-2026-00042`, com busca por código em `GET /api/reservations/codigo/:codigo` (PR #93).
- [x] **Turmas.** Tabela `turmas`, `GET /api/turmas/minhas` (Docente) e CRUD `/api/turmas` (Coordenação), com a tela de gestão no front (PR #79). A quantidade de alunos vem da turma.
- [x] **PAP como arquivo.** `paps` guarda `nome_arquivo` e `mime_type`, o `codigo` é opcional e o arquivo é baixado em `GET /api/reservations/:id/pap`.
- [x] **Justificativa obrigatória na rejeição** (PR #77): `PATCH /api/reservations/:id/reject` exige texto não vazio de até 2000 caracteres.
- [x] **Troca de horário entre Docentes** (tarefa #7): `POST /api/trocas`, `GET /api/trocas?tipo=recebidas|enviadas` e `PATCH /api/trocas/:id` (`ACEITAR`, `RECUSAR` ou `CANCELAR`), só para o Docente, com a tabela `solicitacoes_troca` (migration `2026-11-24_solicitacoes_troca.sql`). Troca **mútua** (oferece um bloco aprovado seu no mesmo laboratório e os dois trocam data e hora) ou **cessão** (só pede; se aceita, o bloco vira uma reserva nova e aprovada de quem pediu). Vale quando o outro professor aceita, sem aval do Técnico, e só com mais de 72 h de antecedência; depois disso o pedido expira. Frontend entregue (tarefa #8): ação no bloco ocupado do Wizard e solicitações no sino do header. O aviso aparece como notificação interna (tarefa #19).
- [x] **Início e fim de aula e feedback** (PR #78): `POST /api/reserva-blocos/:id/inicio`, `POST /api/reserva-blocos/:id/fim` e `POST /api/feedbacks`, com as tabelas `uso_laboratorio` e `feedbacks` (migration `2026-11-12_aula_e_feedback.sql` e `schema.sql`).

**Laboratórios e relatórios**

- [x] **Reativar laboratório** (PR #15): `PATCH /api/laboratorios/:id/reativar`.
- [x] **Status ao vivo e dashboard do laboratório** (PR #71): `GET /api/laboratorios/status-ao-vivo` e `GET /api/laboratorios/:id/dashboard`.
- [x] **Relatórios** (PR #71): `GET /api/relatorios/ocupacao`, `/metricas` e `/exportar` (CSV), só para a Coordenação.
- [x] **Relatórios de 1, 3 ou 6 meses** (tarefa #9): as três rotas aceitam `periodo_meses` (1, 3 ou 6; padrão 1). A janela termina em `mes_ano`, a capacidade é 160 h por laboratório em cada mês, `/ocupacao` devolve `periodo` (`inicio`, `fim`, `meses`) e o CSV de mais de um mês se chama `relatorio-reservas-AAAA-MM-a-AAAA-MM.csv`.
- [x] **Equipamentos** (PR #73 e tarefa #21): o detalhe do laboratório devolve `equipamentos[]`, e o CRUD completo está disponível em `/api/equipamentos` e `/api/laboratorios/:id/equipamentos` (com inativação lógica quando há ocorrências).
- [x] **Foto do laboratório e Object Storage** (PR #87 e tarefa #6): `POST`, `GET` e `DELETE /api/laboratorios/:id/foto`, com `storageService` S3/R2 configurável via `STORAGE_DRIVER=s3|db` para fotos e PAPs (migration `2026-11-25_object_storage_refs.sql`) e fallback legado para `LONGBLOB`.
- [x] **Notificações internas** (tarefa #19): tabela `notificacoes` (migration `2026-11-25_notificacoes.sql`), `GET /api/notificacoes`, `PATCH /api/notificacoes/:id` e `PATCH /api/notificacoes/marcar-todas-lidas`, disparadas automaticamente nos eventos de reserva e troca de horário.

**Conformidade, acessibilidade e calendário**

- [x] **LGPD** (PR #85): consentimento, `GET` e `DELETE /api/lgpd/meus-dados` (anonimização) e páginas `/privacidade` e `/termos`. Migration `2026-11-12_lgpd_conformidade.sql`. Veja o [`LGPD.md`](./LGPD.md).
- [x] **Acessibilidade e VLibras** (PR #88): menu de acessibilidade, teclado e leitor de tela. Só frontend. Veja o [`ACESSIBILIDADE.md`](./ACESSIBILIDADE.md).
- [x] **Calendário de reservas** (PR #84): nova aba **Calendário** para Docente, Técnico e Coordenação. Só frontend.

---

## 2. Pendências

**Antes de produção**

- [ ] **Cores fora da identidade (validar com a PO, tarefa #14).** O fundo usa degradê azul → verde-menta (`--color-bg-to: #c4e7da` em [`global.css`](./frontend/src/app/styles/global.css)) e o chip de Saúde é verde. As cores de status (livre, pendente, ocupado) são de significado e podem ficar.
- [ ] **Revisão jurídica dos textos** de `/termos` e `/privacidade` pela instituição (tarefa #14).

**Backend (levantadas em 02/12/2026, Frente 7 do [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md))**

- [x] **E-mail em `audit_logs` (tarefa #35).** `CREATE_USER` grava apenas `{ perfil }` em `detalhes` (com sanitização em `auditLogService.js`) e `DELETE /api/lgpd/meus-dados` limpa dados pessoais legados de `audit_logs.detalhes` do titular na mesma transação.
- [x] **Trilha de auditoria completa e consulta (tarefa #37).** Passaram a ser auditadas: edição de usuário (`UPDATE_USER`), unidades (`CREATE_UNIDADE`, `UPDATE_UNIDADE`, `DEACTIVATE_UNIDADE`), instituições (`CREATE_INSTITUICAO`, `UPDATE_INSTITUICAO`, `DEACTIVATE_INSTITUICAO`), vínculos (`CREATE_VINCULO`, `UPDATE_VINCULO`, `DELETE_VINCULO`), laboratórios (`CREATE_LABORATORIO`, `UPDATE_LABORATORIO`, `DEACTIVATE_LABORATORIO`, `REACTIVATE_LABORATORIO`) e cancelamento de reservas (`CANCEL_RESERVATION`), sempre sem dados pessoais em `detalhes`. Criada `GET /api/auditoria` (`ADMIN` e `COORDENACAO` da unidade, com ocultação de `ADMIN`, paginação, filtros e índices na migration `2026-12-03_audit_logs_indexes.sql`) e aba **Auditoria** no frontend.
- [x] **Rota de teste `/api/hello` (tarefa #33, issue #38).** Removida (`hello.routes.js` e montagem em `app.js`); o `/api/health` cobre o teste de vida.
- [x] **`bancadas.qr_token` (tarefa #34, issue #37).** Removida do `schema.sql` com a migration `2026-12-03_remove_bancadas_qr_token.sql`.
- [x] **Swagger de `POST /api/turmas/import` (tarefa #39).** Documentados o `requestBody` (`multipart/form-data`, campo `arquivo`, colunas obrigatórias/opcionais e exemplo de CSV), a resposta `{ message, criados, erros }` e os erros `400`, `401`, `403`, `413` e `500`.
- [x] **`npm audit` reprovando o `verify` (tarefa #38).** Vulnerabilidades críticas e altas corrigidas via `npm audit fix` (sem `--force`) em `frontend/` e `backend/`, com `npm run verify` passando integralmente.

**Já resolvido nesta seção (histórico)**

- [x] **`reservas.turma_id`** (tarefa #10): migration `2026-11-25_reservas_turma_id.sql`; `POST /api/reservations` valida a turma ativa do docente/unidade e deriva `curso`, `disciplina` e `qtd_alunos` quando omitidos.
- [x] **Trava para a última Coordenação na LGPD** (PR #93): `DELETE /api/lgpd/meus-dados` bloqueia com `409` a anonimização da única conta `COORDENACAO` ativa.
- [x] **Perfil `ADMIN` oculto** (tarefa #25, PR #104): `ENUM` de `perfil` em `usuarios` e `usuario_unidades` ampliado com `'ADMIN'` (`schema.sql` e migration `2026-11-26_perfil_admin.sql`); criação exclusiva via CLI (`npm run admin:criar`) com senha mascarada e troca obrigatória no primeiro acesso; oculto em listagens, busca por ID, CSV e `esqueci-senha`; atravessa unidades via `X-Unidade-Id`; trava do último `ADMIN` ativo na LGPD e na desativação (`409`).
- [x] **Gestão de unidades e instituições** (tarefa #26, PR #105): CRUD de instituições (`/api/instituicoes`) exclusivo do `ADMIN`; criação/edição/desativação de unidades exclusiva do `ADMIN`, com `409` ao desativar unidade com reservas futuras ou vínculos ativos; `COORDENACAO` restrita às próprias unidades; vínculos em `/api/unidades/:id/vinculos` (ocultando `ADMIN`); painel `GestaoUnidades` no frontend.
- [x] **Reservas sem `turma_id`** (tarefa #29): `POST /api/reservations` aceita `turma` (coluna `VARCHAR(60) NULL`, migration `2026-11-26_reservas_turma.sql`), `curso`, `disciplina` e `qtd_alunos` digitados, mantendo validações e fracionamento.
- [x] **PAP opcional** (tarefa #30, PR #101): anexo e `pap_codigo` (inclusive na cessão de troca) opcionais em todas as áreas, com validação de tipo/conteúdo e tamanho (5 MB) quando houver arquivo.
- [x] **Término dos blocos de 50 min** (tarefa #31, PR #107): corrigido no cálculo de opções de término do Wizard (`features/agendar-lab/model/horarios.js`); o backend continua validando os blocos em `reservationServices.js`.
- [x] **Governança** (tarefa #23, PR #107): `409 DOCENTE_TIME_CONFLICT` quando o docente já tem reserva no mesmo horário em outro laboratório; `PUT /api/users/me` para `nome`, `matricula`, `curso_vinculado`, `setor` e `turno` (integrado na tela `/minha-conta` na tarefa #36); tabela `audit_logs` (migration `2026-11-29_audit_logs.sql`), gravada na criação, desativação, reativação e importação de usuários, na importação de turmas e na aprovação/rejeição de reservas.
- [x] **Importação de turmas via CSV** (tarefa #18, PR #107): `POST /api/turmas/import` (`COORDENACAO` e `ADMIN`), aceitando `docente_id` ou `docente_email`, com resposta `{ criados, erros: [{ linha, motivo }] }`.
- [x] **Validação e normalização de e-mail institucional** (tarefa #12): e-mails em minúsculas (`trim().toLowerCase()`) no login, cadastro, edição, redefinição de senha e importação, com domínio configurável via `ALLOWED_EMAIL_DOMAINS` e `instituicoes.dominio_email`.

---

## 3. Decisões de arquitetura

- **"Ocupado" e a situação da aula são calculados na consulta, não guardados como estado.** A rota de status ao vivo cruza `reserva_blocos` aprovados com `uso_laboratorio`, e `GET /api/reservations/mine` devolve `situacao_aula` (`NAO_INICIADA`, `EM_ANDAMENTO`, `FINALIZADA`).
- **Não há cron.** Uma aula iniciada e nunca finalizada deixa de contar assim que passa do `hora_fim` do bloco, então nada precisa "fechar" o uso. O `node-cron` não está instalado, e o desenho antigo (`POST /api/laboratorios/:id/iniciar` e `/encerrar`, com `encerrado_por = 'SISTEMA'`) foi **descartado**.
- **Decisão da PO (12/11/2026):** qualquer perfil logado (Docente, Técnico ou Coordenação) pode iniciar e finalizar uma aula, sem restrição de dono nem de área. O `:id` das rotas é o `bloco_id` que o `/mine` devolve: cada card do Docente é um bloco.
- **Feedback:** só depois de a aula estar finalizada, nota de 1 a 5, comentário opcional e um feedback por usuário e por bloco.
- **Perfil `ADMIN` (decisões da tarefa #25):**
  - `ADMIN` atravessa todas as instituições e unidades (não depende de vínculo em `usuario_unidades`) e tem acesso total aos módulos de gestão (`Usuários`, `Unidades`, `Instituições`, `Laboratórios`, `Equipamentos`, `Turmas`, `Relatórios`, leitura de `Reservas`), **mas não solicita, aprova, rejeita, cancela reservas nem participa de trocas de horário**.
  - Nenhuma rota HTTP cria ou promove alguém a `ADMIN`; contas `ADMIN` são criadas exclusivamente pelo script `npm run admin:criar` (com entrada de senha mascarada no terminal e `must_change_password = TRUE`).
  - `ADMIN` é oculto para os demais perfis (`GET /api/users` filtra `ADMIN`, e `GET/PUT/DELETE/PATCH /api/users/:id` respondem `404` quando o alvo é `ADMIN`).
  - A última conta `ADMIN` ativa não pode ser desativada nem anonimizada via LGPD (`409`).

---

## 4. Depois do MVP (endpoints)

O único endpoint novo ainda em aberto é o reporte de avarias, que está em stand-by (a consulta da auditoria `GET /api/auditoria` foi entregue na tarefa #37). Fora dele, nenhum endpoint está pendente.

---

## 5. Testes que faltam

- [x] Testes que dependem de horário usando data fixa ou `jest.useFakeTimers().setSystemTime(...)`, para passarem a qualquer hora do dia (veja as armadilhas no [`TESTES.md`](./TESTES.md)).

---

## 6. Fora do escopo e em stand-by (decisão de 25/11/2026)

| Item                                     | Situação                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Mensagens internas** (chat)            | **Removido do escopo.** Não será feito (era a tarefa #20). O dropdown do header foi removido na tarefa #32. |
| **Metas do Docente** e barra do semestre | **Removido do escopo.** Não será feito (era a tarefa #24).                                         |
| **Reporte de avarias** (sem QR Code)     | **Stand-by.** Depende de conversa com a equipe de inventário; a tabela `ocorrencias` já existe.    |

---

## Ordem sugerida

1. Revisão de cores e dos textos legais (#14), antes de produção.
2. LGPD na auditoria (#35) e auditoria completa com consulta (#37) — concluídas.
3. Limpezas pequenas: `/api/hello` (#33), `qr_token` (#34), Swagger da importação de turmas (#39) e `npm audit` (#38) — concluídas.
