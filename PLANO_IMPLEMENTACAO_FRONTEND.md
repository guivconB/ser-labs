# 🎨 Plano de Implementação: Frontend do SERLabs

Documento vivo com o mapa das telas do Figma, as decisões de produto, o que já foi feito e o que falta.
Última atualização: **25/11/2026**.

> **Documentos complementares:**
>
> - Subtasks das demais telas (wizard, aula, aprovação, técnico, coordenação, inventário, header e loading): [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md).
> - O que ainda falta no backend: [`BACKLOG_BACKEND.md`](./BACKLOG_BACKEND.md).
> - Lista numerada de tarefas feitas e em aberto, incluindo os pedidos do cliente de 25/11/2026 (Wizard, `ADMIN`, unidades e tutoriais): [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md).

Fonte do design: arquivo Figma **SERLabs** (`hkyr3BQVO4FBNuNOPr52YV`), páginas **Prototype**, **Design System** e **Componentes**. O design system de verdade está no frame **`A4 - 1` (332:139)** da página Design System (o arquivo não possui variáveis de tokens cadastradas). Os IDs entre parênteses são os `node-id` do Figma: para abrir um frame, troque `:` por `-` na URL (ex.: `?node-id=92-289`).

---

## 0. Decisões de produto (valem mais que o Figma e o README)

| Tema                      | Decisão                                                                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aluno**                 | **Não participa do sistema.** Não tem cadastro nem login e não usa nenhuma tela                                                                                                                                                                                                             |
| **QR Code**               | **Não existe mais.** Nenhuma tela, rota ou fluxo de leitura de QR Code                                                                                                                                                                                                                      |
| **Auto-registro**         | **Descontinuado no fluxo público.** Apenas a Coordenação cadastra contas (`POST /api/users`). A tela de `/register` pública foi descontinuada e o formulário reaproveitado na gestão de usuários da Coordenação                                                                             |
| **Turmas**                | Vêm de **cadastro manual** pela Coordenação (`Q-W2`, `Q-T1`). O Wizard lista as turmas cadastradas do Docente                                                                                                                                                                               |
| **Wizard "Agendar Lab"**  | Stepper de **4 barras** (Turma, Laboratório, Data e hora, Revisão) + Sucesso. Antecedência: mín. 72 h e máx. 15 dias (Saúde e TI). Anexo PAP opcional (JPG/PNG/PDF até 5 MB quando enviado). Sugestão sequencial de grupos com ajuste manual                                                |
| **Reporte de avarias**    | Pode existir, mas **sem QR Code**, e depende de conversa com a equipe de inventário da instituição. Está em **stand-by** (decisão de 25/11/2026, seção 6)                                                                                                                                   |
| **Perfis**                | `DOCENTE`, `TECNICO` e `COORDENACAO`. A **Coordenação tem todos os privilégios do Técnico** e mais os dela                                                                                                                                                                                  |
| **Docente**               | Só **solicita agendamento** e **vê o próprio histórico**, além do que é comum a todos (configurações e notificações)                                                                                                                                                                        |
| **"Câmera dos técnicos"** | É um **painel ao vivo** para Técnico e Coordenação verem **todos os laboratórios ao mesmo tempo**: quais estão com aula agora e quais estão livres. Fica **dentro do dashboard**, depois do login (no protótipo ele aparecia na tela inicial, mas não fica lá). Não tem relação com QR Code |
| **Metas**                 | **Removido do escopo** (decisão de 25/11/2026). Não será produzido, nem para Docente, Técnico ou Coordenação                                                                                                                                                                                |
| **Dados**                 | **100% integrados ao backend real**. Todos os dados mockados foram eliminados; o frontend opera exclusivamente conectado ao backend real e ao seed do banco                                                                                                                                 |

---

## 1. Mapa das telas no Figma

### 1.1 Entrada e autenticação

| #   | Tela               | Frame (node-id)                 | O que tem                                                                                                                   |
| --- | ------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| A1  | Splash / Intro     | `Pag_Intro` (89:266)            | Logo SERLABS + "Sistema de Agendamento de Laboratórios" sobre fundo em degradê azul→amarelo com esferas decorativas         |
| A2  | Intro com botões   | `Pag_Intro Button` (92:273)     | A mesma intro com dois botões: **Entrar** e **Técnico** (ambos levam ao login único; o redirecionamento ocorre pelo perfil) |
| A3  | Login              | `Pag_Entrar` (92:289)           | Card "Entrar": Email, Senha, "Esqueci a senha" e botão de envio                                                             |
| A4  | Registro – passo 1 | `Pag_Registrar Pt.1` (110:133)  | _(Descontinuado no fluxo público)_ Formulário de cadastro reaproveitado na aba Usuários da Coordenação                      |
| A5  | Registro – passo 2 | `Pag_Registrar Pt.2` (113:135)  | _(Descontinuado no fluxo público)_                                                                                          |
| A6  | Registro – passo 3 | `Pag_Registrar Final` (113:160) | _(Descontinuado no fluxo público)_                                                                                          |
| A7  | Loading            | `Pag_Loading` (98:358)          | Logo de esferas grande e centralizado; a ideia é animar as esferas                                                          |

### 1.2 Área do Docente ("Meus Laboratórios")

| #   | Tela / estado     | Frame (node-id)                             | O que tem                                                                                                                                                                                                                                                                                   |
| --- | ----------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Painel principal  | `Pag_Principal` (98:378, 263:863, 300:1583) | Header (logo, abas e ícones de info, chat, notificações e perfil) e as seções **Meus Laboratórios** (card "+ Agendar Lab" + carrossel das próximas reservas) e **Histórico** (busca, "Ver Detalhes" e carrossel). A seção **Metas** do protótipo **não entra para o Docente** (ver seção 0) |
| D2  | Card em aula      | 263:235, 263:1175                           | O botão do card de hoje muda de **Começar aula** para **Finalizar**                                                                                                                                                                                                                         |
| D3  | Modal de feedback | 300:202 → 300:907                           | "Deixar feedback": 5 níveis (Péssimo → Excelente), comentário opcional, Finalizar e confirmação "Feedback Concluído!"                                                                                                                                                                       |

**Card-ticket da reserva:** área (Saúde/Tecnologia), laboratório, data relativa (Hoje, Amanhã ou data), hora de início, intervalo, Disciplina, Período/Turma, PAPS, Curso e **Código do Agendamento** com botão de copiar (ex.: `FFB172730402`).

### 1.3 Wizard "Agendar Lab" (modal sobre o painel, com stepper de 4 barras)

| Passo                    | Frame (node-id)               | Conteúdo                                                                                                                                                                                                                        |
| ------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Escolha a turma       | 195:212 / 201:723             | Selects em cascata Curso, Matéria, Período e Turma (alimentados por `getMinhasTurmas`). Ao lado, painel **Detalhes da turma**: Qtd. de alunos, Líder, Turno, Tipo, Horário e Dia(s)                                             |
| 2. Escolha o Laboratório | 201:923 / 217:337             | Tipo (Saúde/TI) e Laboratório. Em Saúde: anexo obrigatório de **PAP** (PDF, PNG ou JPG até 5 MB) + código opcional. Ao lado, painel com foto/ícone, descrição, local, capacidade e equipamentos                                 |
| 3. Data e horário(s)     | 235:160, 314:588, 306:1835    | Calendário com **esferas por turno** (Manhã, Tarde, Noite), destaque nos dias de aula da turma e bloqueio < 72h / > 15 dias. Seletor de horários por grupo (com sugestão sequencial e ajuste manual) + timeline do dia contínua |
| 4. Revisão e envio       | ❌ (especificado em subtasks) | Cartões de resumo com edição inline, observação, validações finais e envio; seguido de tela de sucesso com `#id`/código gerado                                                                                                  |

Anotações no canvas: labs de Saúde (Anatomia 1/2, Enfermagem, Microbiologia…) e TI (Informática); regras **mínimo 72 horas / máximo 15 dias** (para ambas as áreas, Q-W9); campos do agendamento: _Data, Horário, Curso, Disciplina, Período/Turma, Professor, Laboratório, Paps_.

### 1.4 Área do Técnico (a Coordenação herda)

| #   | Tela                     | Frame (node-id)          | O que tem                                                                                                                                                                                                  |
| --- | ------------------------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Grade de laboratórios    | `Pag_Tecnicos` (343:572) | Abas **Laboratórios / Visão Geral / Metas**, toggle Saúde/Tecnologia e grade de cards por laboratório com indicadores. É a referência visual do **painel ao vivo** (seção 0). A aba Metas fica em stand-by |
| T2  | Dashboard do laboratório | `Pag_Tecnicos` (358:763) | Laboratório, sala e andar; widgets com filtro Dia/Semana/Mês (Agendamentos, Professores mais frequentes, Horário mais solicitado, Lista da semana). **Ainda é wireframe**                                  |

### 1.5 Design System (página `Design System`, 314:126)

- **Cores:** azul `#76B9F0`, amarelo `#E8F076`, verde `#76F086` (livre/sucesso) e vermelho `#FF8383` (ocupado/erro). O azul dos botões (~`#2F5BB7`) e o degradê de fundo azul→amarelo aparecem nas telas. Confirmar o hex exato com `get_variable_defs`.
- **Tipografia:** Inter. Títulos grandes e logo com letras espaçadas.
- **Componentes:** botões em 4 variantes, botões-ícone circulares, toggle, input arredondado, select com chevron e botões de carrossel.

### 1.6 Telas sem desenho no Figma

Estas telas não têm desenho no Figma; a UI segue os componentes e padrões já existentes.

- **Fila de aprovação de agendamentos (Técnico e Coordenação):** ✅ Concluída (`widgets/fila-aprovacoes`): lista com filtros de status (Pendentes, Aprovadas, Rejeitadas, Canceladas, Todas) e área, modal de Aprovar / Rejeitar (justificativa obrigatória na rejeição, com contador de até 2000 caracteres) e download da PAP.
- **Painel da Coordenação:**
  - Gestão de usuários: ✅ na `develop` (PR #54, `widgets/gestao-usuarios`).
  - Relatórios de ocupação: ✅ Concluída (`widgets/relatorios-ocupacao`): indicadores de ocupação geral, horas reservadas, rankings de docentes e horários de pico, métricas de aprovação/tempo médio e exportação em CSV via `getBlob`.
- **Inventário de laboratórios:** ✅ na `develop` (PRs #72 e #73): criar, editar, desativar e reativar com equipamentos (`LaboratorioModal` e `LaboratorioDetalhes`).
- **Minha conta:** ✅ na `develop` (PR #74): dados do usuário logado e troca de senha (`MinhaContaPage`).

---

## 2. Figma × backend: lacunas

| Item                                            | Situação no backend                                                                        | Decisão / próximo passo                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auto-registro** (A4–A6)                       | Só a Coordenação cria contas (`POST /api/users`, protegida)                                | **Descontinuado por regra de negócio e segurança institucional:** apenas a Coordenação cadastra contas. A rota pública `/register` foi descontinuada do fluxo de entrada e o formulário foi aproveitado na aba Usuários da Coordenação (R2–R4, `feat/gestao-usuarios`)                                            |
| **Esqueci a senha**                             | Rota por link no PR #62 (unificado com o #66)                                              | Telas prontas: `/esqueci-senha` pede o e-mail e `/redefinir-senha?token=` cria a nova senha (feature `reset-password`)                                                                                                                                                                                            |
| Botão **Técnico** na intro                      | Login único; o perfil vem no JWT                                                           | Um login só; o redirecionamento é feito pelo perfil (já implementado)                                                                                                                                                                                                                                             |
| Curso/Matéria/Período/Turma + detalhes da turma | `turmas` e `GET /api/turmas/minhas` integradas                                             | **Decisão da PO (09/11 e 10/11):** no Wizard o docente seleciona sua turma via `getMinhasTurmas(docenteId)`. Adaptação no envio com dados reais da turma (`D3/D4`).                                                                                                                                               |
| **PAP** (opcional, tarefa #30)                  | Upload do arquivo (`pap_arquivo`, multipart) e download em `GET /api/reservations/:id/pap` | **Decisão da PO (09/11 e 10/11):** PAP no Passo 2; anexo de arquivo (PDF/PNG/JPG até 5 MB), obrigatório em Saúde até a tarefa #30, que o tornou opcional em todas as áreas, + código/título opcional (`Q-W1`, `Q-W12`, `D2`). Envio real com multipart/form-data e download no detalhe e na fila (W10 concluído). |
| **Código do Agendamento** (`FFB…`)              | Gerado no `POST`: `SAU-AAAA-NNNNN` / `TI-AAAA-NNNNN`                                       | **Decisão de 10/11:** exibido no card, no detalhe e na fila de aprovação.                                                                                                                                                                                                                                         |
| **Começar / Finalizar aula**                    | `POST /api/reserva-blocos/:id/inicio` e `/fim` (PR #78)                                    | Integrado ao backend real. Os botões no card de hoje disparam as ações reais e avançam o status do bloco.                                                                                                                                                                                                         |
| **Feedback** do laboratório                     | `POST /api/feedbacks` (PR #78)                                                             | Integrado ao backend real (Figma 300:202). Após finalizar aula, modal registra nota de 1 a 5 e comentário opcional diretamente no banco.                                                                                                                                                                          |
| **Painel ao vivo**                              | `GET /api/laboratorios/status-ao-vivo` (PR #71)                                            | Integrado na `develop`.                                                                                                                                                                                                                                                                                           |
| Esferas de disponibilidade e timeline           | `GET /api/laboratorios/:id/disponibilidade` pronto                                         | Integrado no Wizard com dados reais (mês e dia) e badge "Em análise" para status PENDENTE.                                                                                                                                                                                                                        |
| Status "Pendente / Aprovada" no card            | `reservas.status` existe                                                                   | Badge implementado nos cards e refletido em tempo real.                                                                                                                                                                                                                                                           |

---

## 3. Branches e PRs

Estado das branches e PRs em 12/11/2026:

- **Branch `feat/aprovacoes-e-painel-docente` (atual):** unifica o trabalho útil dos PRs #67 e #68 sobre a `develop` atual (com #70, #71, #72, #73, #74). Inclui:
  - Fila de aprovações com filtros de status e modal de decisão;
  - Painel do Docente com listagens `/mine`, detalhe e cancelamento;
  - Wizard completo com W10 (grupos explícitos e upload real de PAP);
  - Aba Relatórios da Coordenação com métricas e exportação CSV;
  - Integração completa de Começar/Finalizar aula e Feedback com rotas reais do backend;
  - Seed de homologação atualizado com equipamentos e testes de integração.
- **PR #62** (`feat/emails-transacionais`) e **PR #66** (`feat/notificacoes-email-reservas`): tratam dos mesmos e-mails de reserva; a serem unificados pelo backend.

---

## 4. Regras de acesso por perfil

| Funcionalidade                               | Docente | Técnico | Coordenação | Admin | Permissão no código      |
| -------------------------------------------- | :-----: | :-----: | :---------: | :---: | ------------------------ |
| Configurações                                |   ✅    |   ✅    |     ✅      |  ✅   | `VER_CONFIGURACOES`      |
| Mensagens internas (sai na tarefa #32)       |   ✅    |   ✅    |     ✅      |  ✅   | `VER_MENSAGENS`          |
| Notificações                                 |   ✅    |   ✅    |     ✅      |  ✅   | `VER_NOTIFICACOES`       |
| Calendário de reservas                       |   ✅    |   ✅    |     ✅      |  ✅   | `VER_CALENDARIO`         |
| Solicitar agendamento de laboratório         |   ✅    |   ✅    |     ✅      |   —   | `SOLICITAR_AGENDAMENTO`  |
| Ver o próprio histórico                      |   ✅    |    —    |      —      |   —   | `VER_PROPRIO_HISTORICO`  |
| Painel ao vivo dos laboratórios ("câmera")   |    —    |   ✅    |     ✅      |  ✅   | `VER_PAINEL_AO_VIVO`     |
| Aprovar ou rejeitar agendamentos             |    —    |   ✅    |     ✅      |   —   | `APROVAR_AGENDAMENTOS`   |
| Gerenciar laboratórios / inventário          |    —    |   ✅    |     ✅      |  ✅   | `GERENCIAR_LABORATORIOS` |
| Relatórios gerenciais                        |    —    |    —    |     ✅      |  ✅   | `VER_RELATORIOS`         |
| Gerenciar turmas (inclui importação por CSV) |    —    |    —    |     ✅      |  ✅   | `GERENCIAR_TURMAS`       |
| Gerenciar usuários                           |    —    |    —    |     ✅      |  ✅   | `GERENCIAR_USUARIOS`     |
| Desativar e reativar laboratórios            |    —    |    —    |     ✅      |  ✅   | `EXCLUIR_LABORATORIO`    |
| Gerenciar unidades e instituições            |    —    |    —    |      —      |  ✅   | `GERENCIAR_UNIDADES`     |

O `ADMIN` é oculto para os outros perfis e só é criado pelo script `npm run admin:criar` no backend (veja o [`BACKLOG_BACKEND.md`](./BACKLOG_BACKEND.md), seção 3). A aba **Unidades** aparece para quem tem `GERENCIAR_USUARIOS` (Coordenação e Admin): a Coordenação vê a própria unidade e gere os vínculos dela, e só o Admin cria, edita e desativa unidades e instituições (o `GestaoUnidades` decide pelo perfil; a permissão `GERENCIAR_UNIDADES` existe no mapa, mas ainda não é usada na tela).

O mapa fica em `frontend/src/entities/user/model/permissions.js`. A checagem no front é **só visual**; quem garante o acesso é o backend (`roleMiddleware`). O JWT do login traz `id`, `perfil` e `exp`.

---

## 5. Dashboard por perfil: subtasks

Tamanhos: P (até meio dia), M (1 a 2 dias), G (3 dias ou mais). Subtasks integradas ao backend real.

### Bloco A: base ✅ feito em `feat/dashboard-base`

| #   | Subtask                       | Status | O que foi entregue                                                                                                                                                                                                                                                                                                                                                 |
| --- | ----------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | Base de login e cadastro      |   ✅   | Vem da `develop` (PR #7)                                                                                                                                                                                                                                                                                                                                           |
| A2  | Sessão                        |   ✅   | `SessionProvider` + `useSession()` (`entities/user`): lê `perfil`/`exp` do JWT, mantém a sessão ao recarregar e sai sozinho quando o token expira. O armazenamento é o de `shared/lib/session.js` (chaves `serlabs.token` e `serlabs.user`), o mesmo que o `http.js` usa para mandar o token. Ninguém deve gravar no `localStorage` direto: use `signIn`/`signOut` |
| A3  | Permissões e rotas protegidas |   ✅   | `hasPermission()`, `usePermission()`, `<Can permissao>` e `ProtectedRoute` / `PublicOnlyRoute` (`app/routes`). Coordenação herda do Técnico                                                                                                                                                                                                                        |
| A4  | Eliminação de dados mockados  |   ✅   | Todo dado mock e flag `VITE_USE_MOCKS` eliminados. O frontend consome exclusivamente a API real em todas as entidades (`entities/*`), com validações e estados reais.                                                                                                                                                                                              |
| A5  | Rotas por perfil              |   ✅   | `/painel` redireciona: Docente → `/painel/docente`; Técnico e Coordenação → `/painel/tecnico`. Login leva ao painel; quem já está logado e abre `/login` vai direto para o painel. As páginas provisórias (`widgets/painel-placeholder`) foram substituídas pelo `AppShell` e pelos painéis reais                                                                  |

### Bloco B: shell comum (todos os perfis) ✅ feito em `feat/dashboard-painel`

| #   | Subtask                                                                                                                                  | Status | Entrega                                                                                                                                                                                     | Tam. | Depende de |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| B1  | `AppShell`: header com logo e área de conteúdo                                                                                           |   ✅   | Layout com fundo em degradê, usado por todos os painéis; substitui o `PainelPlaceholder` (`widgets/app-shell`)                                                                              |  M   |     A      |
| B2  | Abas do header por perfil                                                                                                                |   ✅   | Docente: Meus Labs / Histórico. Técnico: Painel ao vivo / Laboratórios / Aprovações. Coordenação: as do Técnico + Relatórios / Usuários. Tudo vem de `tabsConfig.js` filtrado por permissão |  P   |     B1     |
| B3  | Ícones do header: info, notificações e menu do perfil (Configurações, Sair); o ícone de mensagens sai (chat removido do escopo em 25/11) |   ✅   | Dropdowns acessíveis com conteúdo placeholder (`HeaderActions.jsx`); Sair chama `signOut()`                                                                                                 |  M   |     B1     |

### Bloco C: painel do Docente ✅ feito em `feat/dashboard-painel`

| #   | Subtask                                      | Status | Entrega                                                                                                                                                 | Tam. | Depende de |
| --- | -------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| C1  | `ReservaCard` (ticket) em `entities/reserva` |   ✅   | Área, laboratório, data relativa, hora, disciplina, turma, PAPS, curso, código com botão de copiar e badge de status; variantes `proxima` e `historico` |  M   |     A      |
| C2  | `shared/ui/Carousel`                         |   ✅   | Rolagem horizontal com setas e teclado                                                                                                                  |  P   |     —      |
| C3  | Seção "Meus Laboratórios"                    |   ✅   | Card "+ Agendar Lab" (abre o modal placeholder do wizard) e carrossel de `getMinhasReservas()`                                                          |  P   |   C1, C2   |
| C4  | Seção "Histórico"                            |   ✅   | Carrossel de `getHistorico()`, busca por texto e modal "Ver detalhes"                                                                                   |  M   |   C1, C2   |
| C5  | Estados de tela                              |   ✅   | Carregando (skeleton), vazio e erro com "tentar de novo"                                                                                                |  P   |   C3, C4   |

### Bloco D: painel do Técnico (a Coordenação herda) ✅ feito em `feat/painel-tecnico` (PR #43)

| #   | Subtask                                    | Status | Entrega                                                                                                                                                                                                                                                                                        | Tam. | Depende de |
| --- | ------------------------------------------ | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| D1  | **Painel ao vivo** ("câmera dos técnicos") |   ✅   | `widgets/painel-ao-vivo`: todos os laboratórios ao mesmo tempo, usando `getStatusAoVivo()`: em aula (docente, disciplina e horário), livre (próxima reserva) ou em manutenção; filtro Saúde/Tecnologia e atualização periódica. Mantém o último dado se a atualização falhar                   |  M   |     B1     |
| D2  | Grade / gestão de laboratórios             |   ✅   | `widgets/grade-laboratorios`: lista de `getLaboratorios()` com detalhes de cada laboratório                                                                                                                                                                                                    |  M   |     B1     |
| D3  | Dashboard do laboratório (T2)              |   ✅   | `widgets/dashboard-laboratorio`, em `/painel/tecnico/laboratorios/:id` (`ROUTES.DASHBOARD_LABORATORIO`): agendamentos, professores mais frequentes, horário mais solicitado e lista da semana. **Um filtro Dia/Semana/Mês global**, e não um por widget como no Figma (wireframe), a confirmar |  G   |     D2     |

### Bloco E: Coordenação ✅

| #   | Subtask                            | Status | Entrega                                                                                                                                                                                                         | Tam. | Depende de |
| --- | ---------------------------------- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| E1  | Abas extras (Relatórios, Usuários) |   ✅   | Aparecem só para a Coordenação (`VER_RELATORIOS`, `GERENCIAR_USUARIOS`). **Relatórios** virou a tela real (`widgets/relatorios-ocupacao`, PR #71 e tarefa #9); **Usuários** virou a gestão real (PR #54, R2–R4) |  P   |     B2     |

### Bloco F: qualidade ✅

| #   | Subtask                        | Status | Entrega                                                                                                                                              | Tam. |
| --- | ------------------------------ | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------------- | :--: |
| F1  | Testes por perfil no dashboard |   ✅   | Renderizam como Docente, Técnico e Coordenação e verificam o que aparece ou some (`App.test.jsx`, `AppShell.test.jsx`, `PainelTecnicoPage.test.jsx`) |  P   |

**Ordem seguida:** B1–B3 (uma pessoa) e C1 + C2 (outra pessoa) em paralelo → C3 → C4 → C5 (painel do Docente) → D1, D2, D3 e E1 (painel do Técnico e da Coordenação) → F1. **O que falta do dashboard** está na seção 6 (fila de aprovação, relatórios, Loading) e no `PLANO_SUBTASKS_TELAS.md`.

---

## 6. Backlog / TODO

| Item                                  | Para quem             | Status / observação                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Intro (A2)**                        | —                     | ✅ **Feita** (PR #50). Tela estática com fundo, símbolo do logo, título, subtítulo e botões Entrar/Técnico levando para `/login`                                                                                                                                                                                                                                                                                                                                                              |
| **Loading (A7) com animação do logo** | —                     | TODO. O Figma **não tem keyframes** (o movimento não está especificado). O `Logo.jsx` já desenha as 7 esferas como `<circle>` separados, e isso permite animar cada uma. Níveis: 1) logo inteiro pulsando ou girando (~2h); 2) cada esfera com movimento próprio só com CSS (0,5 a 1 dia, **recomendado**); 3) logo "viajando" da Intro para o Loading (1 a 2 dias, com biblioteca). Respeitar `prefers-reduced-motion`. **Antes:** pedir vídeo/GIF ou descrição do movimento a quem desenhou |
| **Fila de aprovação de agendamentos** | Técnico e Coordenação | ✅ **Concluída**. Lista com filtros por status e área, modal de aprovação/rejeição com justificativa obrigatória e download da PAP integrados ao backend real.                                                                                                                                                                                                                                                                                                                                |
| **Painel da Coordenação**             | Coordenação           | Gestão de usuários **feita** (PR `feat/gestao-usuarios`, 10/11/2026). Relatórios de ocupação **feitos** (aba Relatórios, ligada a `/api/relatorios`)                                                                                                                                                                                                                                                                                                                                          |
| **Reporte de avarias** (sem QR Code)  | A definir             | **Stand-by** (decisão de 25/11/2026): depende de conversa com a equipe de inventário da instituição. A tabela `ocorrencias` existe no banco                                                                                                                                                                                                                                                                                                                                                   |
| **Metas**                             | —                     | **Removido do escopo** (decisão de 25/11/2026)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Wizard "Agendar Lab"                  | Docente               | ✅ **Feito** (PR #59), com o limite de blocos de 50 min em Saúde validado no backend (PR #64). Especificação na seção 3.2 do [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md)                                                                                                                                                                                                                                                                                                           |
| Começar / Finalizar aula e feedback   | Docente               | ✅ **Concluída** (PR #78). Ações reais no card e modal de feedback integrado ao backend.                                                                                                                                                                                                                                                                                                                                                                                                      |
| Solicitação de troca de horário       | Docente               | ✅ **Concluída** (tarefas #7 e #8): ação no bloco ocupado do Wizard (`FormPedirTroca`) e solicitações no sino do header (`TrocasNotificacoes`). Regras de 24/11/2026                                                                                                                                                                                                                                                                                                                          |
| Integração com o backend              | Todos                 | ✅ **Concluída**. Todas as chamadas em `entities/*/api` conectadas ao backend real sem mocks (seção 7).                                                                                                                                                                                                                                                                                                                                                                                       |

**Decisões de 25/11/2026:** mensagens internas (chat) e Metas **saíram do escopo**; o reporte de avarias fica em **stand-by**; os pedidos novos do cliente (Wizard, `ADMIN`, unidades e tutoriais) estão nas tarefas #25 a #31 do [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md). **Entregues entre 26/11 e 30/11/2026:** perfil `ADMIN` (PR #104), gestão de unidades e instituições (PR #105), tutoriais guiados (PR #106), PAP opcional (PR #101), indicadores de turno removidos do Wizard (#27), digitação manual de turma (#29), término dos blocos de 50 min (#31), governança e auditoria (#23) e importação de turmas por CSV (#18), os três últimos no PR #107. **Em aberto no front:** remover o dropdown de mensagens (#32), editar os próprios dados em `/minha-conta` (#36) e o Loading animado (#22). **Entregues depois de 12/11/2026:** notificações reais no sino (tarefa #19), troca de horário (tarefas #7 e #8), CRUD de equipamentos (tarefa #21), relatórios de 1, 3 e 6 meses (tarefa #9), multi-unidade (tarefas #1 a #5), importação de usuários por CSV (tarefa #17) e `reservas.turma_id` (tarefa #10). **Entregues em 16/11/2026:** visão em calendário como aba **Calendário** (PR #84), LGPD (PR #85, veja o [`LGPD.md`](./LGPD.md)), acessibilidade com VLibras (PR #88, veja o [`ACESSIBILIDADE.md`](./ACESSIBILIDADE.md)) e foto do laboratório (PR #87).

---

## 7. Integração exclusiva com o backend real (sem mocks)

- Todo dado mockado, flag `VITE_USE_MOCKS` e arquivos `*.mock.js` foram **definitivamente eliminados**.
- O frontend opera em modo único conectado ao backend real via `npm run dev` (que sobe o Vite na porta 5173 e direciona as chamadas para a API em `http://localhost:3000`).
- O frontend não é utilizável sem o backend no ar e o seed do banco de dados executado (`npm run db:seed`). Quando o backend estiver offline, as telas exibirão estado de erro amigável com opção de "Tentar de novo", nunca exibindo dados simulados.
- As credenciais de acesso para homologação e desenvolvimento local vêm diretamente do seed do banco (`backend/db/seed.sql`):

  | Perfil      | Email                        | Senha            |
  | ----------- | ---------------------------- | ---------------- |
  | Coordenação | `coordenacao@serlabs.edu.br` | `coordenacao123` |
  | Docente     | `docente@serlabs.edu.br`     | `docente123`     |
  | Docente 2   | `docente2@serlabs.edu.br`    | `docente123`     |
  | Técnico     | `tecnico@serlabs.edu.br`     | `tecnico123`     |
  | Técnico TI  | `tecnico.ti@serlabs.edu.br`  | `tecnico123`     |

- Nos testes (Jest), funções de API e requisições HTTP são simuladas pontualmente dentro dos próprios arquivos de teste (`jest.mock` ou fetch simulado), sem importar ou depender de mocks no código de produção.

---

## 8. Como puxar o design na hora de codar

Para cada frame, use `get_design_context` (MCP do Figma) com o node-id das tabelas da seção 1 para obter medidas, cores e assets exatos, e `get_variable_defs` para confirmar os tokens.
