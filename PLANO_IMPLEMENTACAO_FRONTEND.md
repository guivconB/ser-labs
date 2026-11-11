# 🎨 Plano de Implementação: Frontend do SERLabs

Documento vivo com o mapa das telas do Figma, as decisões de produto, o que já foi feito e o que falta.
Última atualização: **10/11/2026**.

> **Documentos complementares:**
>
> - Subtasks das demais telas (wizard, aula, aprovação, técnico, coordenação, inventário, header e loading): [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md).
> - Estudo de viabilidade, contratos e arquitetura do Wizard: [`ESTUDO_WIZARD_AGENDAMENTO.md`](./ESTUDO_WIZARD_AGENDAMENTO.md).
> - Backend de reservas, divergências D1–D12 e fases de integração: [`PLANO_INTEGRACAO_RESERVAS.md`](./PLANO_INTEGRACAO_RESERVAS.md).

Fonte do design: arquivo Figma **SERLabs** (`hkyr3BQVO4FBNuNOPr52YV`), páginas **Prototype**, **Design System** e **Componentes**. O design system de verdade está no frame **`A4 - 1` (332:139)** da página Design System (o arquivo não possui variáveis de tokens cadastradas). Os IDs entre parênteses são os `node-id` do Figma: para abrir um frame, troque `:` por `-` na URL (ex.: `?node-id=92-289`).

---

## 0. Decisões de produto (valem mais que o Figma e o README)

| Tema                      | Decisão                                                                                                                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aluno**                 | **Não participa do sistema.** Não tem cadastro nem login e não usa nenhuma tela                                                                                                                                                                                                             |
| **QR Code**               | **Não existe mais.** Nenhuma tela, rota ou fluxo de leitura de QR Code                                                                                                                                                                                                                      |
| **Auto-registro**         | **Descontinuado no fluxo público.** Apenas a Coordenação cadastra contas (`POST /api/users`). A tela de `/register` pública foi descontinuada e o formulário reaproveitado na gestão de usuários da Coordenação                                                                             |
| **Turmas**                | Vêm de **cadastro manual** pela Coordenação (`Q-W2`, `Q-T1`). O Wizard lista as turmas cadastradas do Docente                                                                                                                                                                               |
| **Wizard "Agendar Lab"**  | Stepper de **4 barras** (Turma, Laboratório, Data e hora, Revisão) + Sucesso. Antecedência: mín. 72 h e máx. 15 dias (Saúde e TI). Saúde exige anexo PAP (JPG/PNG/PDF até 5 MB). Sugestão sequencial de grupos com ajuste manual                                                            |
| **Reporte de avarias**    | Pode existir, mas **sem QR Code**, e depende de conversa com a equipe de inventário da instituição. Fica no backlog (seção 6)                                                                                                                                                               |
| **Perfis**                | `DOCENTE`, `TECNICO` e `COORDENACAO`. A **Coordenação tem todos os privilégios do Técnico** e mais os dela                                                                                                                                                                                  |
| **Docente**               | Só **solicita agendamento** e **vê o próprio histórico**, além do que é comum a todos (configurações, mensagens internas e notificações)                                                                                                                                                    |
| **"Câmera dos técnicos"** | É um **painel ao vivo** para Técnico e Coordenação verem **todos os laboratórios ao mesmo tempo**: quais estão com aula agora e quais estão livres. Fica **dentro do dashboard**, depois do login (no protótipo ele aparecia na tela inicial, mas não fica lá). Não tem relação com QR Code |
| **Metas**                 | **Em stand-by** (o time ainda discute se vai existir). Se existir, será de **Técnico/Coordenação**, nunca do Docente. Não produzir por enquanto                                                                                                                                             |
| **Dados**                 | Por enquanto as telas usam **dados mockados**. A integração com o backend vem depois                                                                                                                                                                                                        |

---

## 1. Mapa das telas no Figma

### 1.1 Entrada e autenticação

| #   | Tela               | Frame (node-id)                 | O que tem                                                                                                                   |
| --- | ------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| A1  | Splash / Intro     | `Pag_Intro` (89:266)            | Logo SERLABS + "Sistema de Agendamento de Laboratórios" sobre fundo em degradê azul→amarelo com esferas decorativas         |
| A2  | Intro com botões   | `Pag_Intro Button` (92:273)     | A mesma intro com dois botões: **Entrar** e **Técnico** (ambos levam ao login único; o redirecionamento ocorre pelo perfil) |
| A3  | Login              | `Pag_Entrar` (92:289)           | Card "Entrar": link "Primeira vez?", Email, Senha, "Esqueci a senha" e botão de envio                                       |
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

### 1.6 Sem tela no Figma (precisa de desenho)

- **Fila de aprovação** de agendamentos (Técnico e Coordenação)
- **Painel da Coordenação** (relatórios gerenciais e gestão de usuários)
- **CRUD de inventário** (laboratórios e equipamentos)

---

## 2. Figma × backend: lacunas

| Item                                            | Situação no backend                                                                                                  | Decisão / próximo passo                                                                                                                                                                                                                                                |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auto-registro** (A4–A6)                       | Só a Coordenação cria contas (`POST /api/users`, protegida)                                                          | **Descontinuado por regra de negócio e segurança institucional:** apenas a Coordenação cadastra contas. A rota pública `/register` foi descontinuada do fluxo de entrada e o formulário foi aproveitado na aba Usuários da Coordenação (R2–R4, `feat/gestao-usuarios`) |
| **Esqueci a senha**                             | `POST /api/users/esqueci-senha` envia o link por email e `POST /api/users/redefinir-senha` troca a senha com o token | Falta no front: formulário de email em `/esqueci-senha` e a página `/redefinir-senha?token=...` (nova senha), que é para onde o link do email aponta. Hoje a página ainda orienta a procurar a Coordenação                                                             |
| Botão **Técnico** na intro                      | Login único; o perfil vem no JWT                                                                                     | Um login só; o redirecionamento é feito pelo perfil (já implementado)                                                                                                                                                                                                  |
| Curso/Matéria/Período/Turma + detalhes da turma | `reservas` guarda texto livre; não há tabela de turmas                                                               | **Decisão da PO (09/11 e 10/11):** cadastro manual de turmas pela Coordenação (`Q-W2`, `Q-T1`); no Wizard o docente seleciona sua turma via `getMinhasTurmas(docenteId)`. Adaptação inicial no envio: envia os campos da turma escolhida (`D3/D4`)                     |
| **PAP** (obrigatório em Saúde)                  | Existe a tabela `paps`                                                                                               | **Decisão da PO (09/11 e 10/11):** PAP fica no Passo 2 (Laboratório); anexo de arquivo obrigatório (PDF/PNG/JPG até 5 MB) + código/título opcional (`Q-W1`, `Q-W12`, `D2`)                                                                                             |
| **Código do Agendamento** (`FFB…`)              | Não existe                                                                                                           | **Decisão de 10/11:** backend gerará formato legível `SAU-AAAA-NNNNN` / `TI-AAAA-NNNNN`. Enquanto o backend não gerar, o front exibe `#id` (`D9`)                                                                                                                      |
| **Começar / Finalizar aula**                    | Não existe                                                                                                           | Novo status ou check-in em `reserva_blocos`                                                                                                                                                                                                                            |
| **Feedback** do laboratório                     | Não existe tabela                                                                                                    | Criar `feedbacks`                                                                                                                                                                                                                                                      |
| **Painel ao vivo**                              | Não existe endpoint                                                                                                  | Criar `GET /api/laboratorios/status-ao-vivo` (o mock já define o formato)                                                                                                                                                                                              |
| Esferas de disponibilidade e timeline           | Não há endpoint de reservas                                                                                          | Mocks de disponibilidade mensal e diária prontos em `feat/reserva-regras`; aguarda rota real do backend (`B3`)                                                                                                                                                         |
| Status "Pendente / Aprovada" no card            | `reservas.status` existe                                                                                             | Badge já implementado nos cards                                                                                                                                                                                                                                        |

---

## 3. Branches

| Branch                                   | Conteúdo                                                                                     | Situação                          |
| ---------------------------------------- | -------------------------------------------------------------------------------------------- | --------------------------------- |
| `docs/decisoes-wizard`                   | Decisões da PO (09 e 10/11), `ESTUDO_WIZARD_AGENDAMENTO.md` e `PLANO_INTEGRACAO_RESERVAS.md` | ✅ Mergeada na `develop` (PR #51) |
| `feat/laboratorios-reativacao`           | Reativação de laboratório e erro 500 centralizado (JPablo)                                   | ✅ Mergeada na `develop` (PR #15) |
| `feat/reservation`                       | Módulo de reservas oficial no backend (`/api/reservations`)                                  | ✅ Mergeada na `develop` (PR #14) |
| `feat/dashboard-base`                    | **Bloco A do dashboard** (seção 5): sessão, permissões, mocks e rotas por perfil             | ✅ Mergeada na `develop` (PR #12) |
| `feat/-telas-de-cadastro`                | Login (A3), Registro, Esqueci a senha, `AuthLayout`, UI kit inicial                          | ✅ Mergeada na `develop` (PR #7)  |
| `feat/laboratorios`                      | `GET/POST/PUT/DELETE /api/laboratorios` e `GET /api/areas`, com testes                       | ✅ Mergeada na `develop` (PR #10) |
| `docs/docker-banco-de-dados`             | Guia de banco e docker (`BANCO_DE_DADOS.md`)                                                 | ✅ Mergeada na `develop` (PR #11) |
| `feat/painel-tecnico`                    | Painel ao vivo, grade e dashboard dos laboratórios, abas da Coordenação (blocos D, E e F)    | ✅ Mergeada na `develop` (PR #43) |
| `refactor/reservas-handler-central`      | Controllers de reservas passam a usar o handler central de erros (JPablo)                    | ✅ Mergeada na `develop` (PR #56) |
| `feat/ui-timepicker-switch`              | `Switch` (U16) e `TimeRangePicker` (U13)                                                     | ✅ Mergeada na `develop` (PR #52) |
| `feat/reserva-regras`                    | Mocks/APIs de área, turma, laboratório, disponibilidade e regras                             | ✅ Mergeada na `develop` (PR #53) |
| `feat/gestao-usuarios`                   | Aba Usuários da Coordenação (R2–R4), `ConfirmDialog` (U4), `http.js`                         | ✅ Mergeada na `develop` (PR #54) |
| `feat/usuarios-perfis-v2`                | Perfis de usuário no backend: só o próprio usuário ou a Coordenação lê `GET /users/:id`      | ✅ Mergeada na `develop` (PR #58) |
| `feat/ui-stepper-calendar`               | `Stepper` (U5) e `Calendar` (U12)                                                            | 🟢 PR #55 em revisão (aprovado)   |
| `feat/ui-file-upload`                    | `FileUpload` (U17), para o anexo da PAP                                                      | 🟡 PR #57 em revisão              |
| `feat/wizard-casca`                      | Wizard "Agendar Lab" (W1–W9), que usa Stepper, Calendar, TimeRangePicker e FileUpload        | 🟡 PR #59 em revisão              |
| `feature/prototype-dashboard` (só local) | Protótipo antigo de calendário e gráficos (`recharts`, `lucide-react`)                       | Só referência descartável         |

---

## 4. Regras de acesso por perfil

| Funcionalidade                             | Docente | Técnico | Coordenação | Permissão no código      |
| ------------------------------------------ | :-----: | :-----: | :---------: | ------------------------ |
| Configurações                              |   ✅    |   ✅    |     ✅      | `VER_CONFIGURACOES`      |
| Mensagens internas                         |   ✅    |   ✅    |     ✅      | `VER_MENSAGENS`          |
| Notificações                               |   ✅    |   ✅    |     ✅      | `VER_NOTIFICACOES`       |
| Solicitar agendamento de laboratório       |   ✅    |    —    |      —      | `SOLICITAR_AGENDAMENTO`  |
| Ver o próprio histórico                    |   ✅    |    —    |      —      | `VER_PROPRIO_HISTORICO`  |
| Painel ao vivo dos laboratórios ("câmera") |    —    |   ✅    |     ✅      | `VER_PAINEL_AO_VIVO`     |
| Aprovar ou rejeitar agendamentos           |    —    |   ✅    |     ✅      | `APROVAR_AGENDAMENTOS`   |
| Gerenciar laboratórios / inventário        |    —    |   ✅    |     ✅      | `GERENCIAR_LABORATORIOS` |
| Relatórios gerenciais                      |    —    |    —    |     ✅      | `VER_RELATORIOS`         |
| Gerenciar usuários                         |    —    |    —    |     ✅      | `GERENCIAR_USUARIOS`     |

O mapa fica em `frontend/src/entities/user/model/permissions.js`. A checagem no front é **só visual**; quem garante o acesso é o backend (`roleMiddleware`). O JWT do login traz `id`, `perfil` e `exp`.

---

## 5. Dashboard por perfil: subtasks

Tamanhos: P (até meio dia), M (1 a 2 dias), G (3 dias ou mais). Todas as subtasks usam dados mockados.

### Bloco A: base ✅ feito em `feat/dashboard-base`

| #   | Subtask                       | Status | O que foi entregue                                                                                                                                                                                                                                                                                                                                                 |
| --- | ----------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | Base de login e cadastro      |   ✅   | Vem da `develop` (PR #7)                                                                                                                                                                                                                                                                                                                                           |
| A2  | Sessão                        |   ✅   | `SessionProvider` + `useSession()` (`entities/user`): lê `perfil`/`exp` do JWT, mantém a sessão ao recarregar e sai sozinho quando o token expira. O armazenamento é o de `shared/lib/session.js` (chaves `serlabs.token` e `serlabs.user`), o mesmo que o `http.js` usa para mandar o token. Ninguém deve gravar no `localStorage` direto: use `signIn`/`signOut` |
| A3  | Permissões e rotas protegidas |   ✅   | `hasPermission()`, `usePermission()`, `<Can permissao>` e `ProtectedRoute` / `PublicOnlyRoute` (`app/routes`). Coordenação herda do Técnico                                                                                                                                                                                                                        |
| A4  | Dados mockados                |   ✅   | `VITE_USE_MOCKS` (ligado por padrão), login mock com uma conta por perfil, `getMinhasReservas()`, `getHistorico()`, `getReservasPendentes()` (`entities/reserva`) e `getLaboratorios()`, `getStatusAoVivo()` (`entities/laboratorio`)                                                                                                                              |
| A5  | Rotas por perfil              |   ✅   | `/painel` redireciona: Docente → `/painel/docente`; Técnico e Coordenação → `/painel/tecnico`. Login leva ao painel; quem já está logado e abre `/login` vai direto para o painel. As páginas provisórias (`widgets/painel-placeholder`) foram substituídas pelo `AppShell` e pelos painéis reais                                                                  |

### Bloco B: shell comum (todos os perfis) ✅ feito em `feat/dashboard-painel`

| #   | Subtask                                                                                | Status | Entrega                                                                                                                                                                                     | Tam. | Depende de |
| --- | -------------------------------------------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| B1  | `AppShell`: header com logo e área de conteúdo                                         |   ✅   | Layout com fundo em degradê, usado por todos os painéis; substitui o `PainelPlaceholder` (`widgets/app-shell`)                                                                              |  M   |     A      |
| B2  | Abas do header por perfil                                                              |   ✅   | Docente: Meus Labs / Histórico. Técnico: Painel ao vivo / Laboratórios / Aprovações. Coordenação: as do Técnico + Relatórios / Usuários. Tudo vem de `tabsConfig.js` filtrado por permissão |  P   |     B1     |
| B3  | Ícones do header: info, mensagens, notificações e menu do perfil (Configurações, Sair) |   ✅   | Dropdowns acessíveis com conteúdo placeholder (`HeaderActions.jsx`); Sair chama `signOut()`                                                                                                 |  M   |     B1     |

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

| #   | Subtask                            | Status | Entrega                                                                                                                                                                          | Tam. | Depende de |
| --- | ---------------------------------- | :----: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------: |
| E1  | Abas extras (Relatórios, Usuários) |   ✅   | Aparecem só para a Coordenação (`VER_RELATORIOS`, `GERENCIAR_USUARIOS`). **Relatórios** segue como placeholder "Em construção"; **Usuários** virou a gestão real (PR #54, R2–R4) |  P   |     B2     |

### Bloco F: qualidade ✅

| #   | Subtask                        | Status | Entrega                                                                                                                                              | Tam. |
| --- | ------------------------------ | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------------- | :--: |
| F1  | Testes por perfil no dashboard |   ✅   | Renderizam como Docente, Técnico e Coordenação e verificam o que aparece ou some (`App.test.jsx`, `AppShell.test.jsx`, `PainelTecnicoPage.test.jsx`) |  P   |

**Ordem seguida:** B1–B3 (uma pessoa) e C1 + C2 (outra pessoa) em paralelo → C3 → C4 → C5 (painel do Docente) → D1, D2, D3 e E1 (painel do Técnico e da Coordenação) → F1. **O que falta do dashboard** está na seção 6 (fila de aprovação, relatórios, Loading) e no `PLANO_SUBTASKS_TELAS.md`.

---

## 6. Backlog / TODO

| Item                                  | Para quem                                       | Status / observação                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Intro (A2)**                        | Bom exercício para quem está começando no front | TODO. **Guia passo a passo: [`TAREFA_TELA_INTRO.md`](./TAREFA_TELA_INTRO.md)**. Tela estática: fundo, símbolo do logo, título, subtítulo e botões Entrar/Técnico levando para `/login`. As imagens do Figma já estão em `frontend/src/shared/assets/brand/`. Complexidade baixa (meio dia a 1 dia). Vai substituir a página provisória de `/`                                                                                                                                                 |
| **Loading (A7) com animação do logo** | —                                               | TODO. O Figma **não tem keyframes** (o movimento não está especificado). O `Logo.jsx` já desenha as 7 esferas como `<circle>` separados, e isso permite animar cada uma. Níveis: 1) logo inteiro pulsando ou girando (~2h); 2) cada esfera com movimento próprio só com CSS (0,5 a 1 dia, **recomendado**); 3) logo "viajando" da Intro para o Loading (1 a 2 dias, com biblioteca). Respeitar `prefers-reduced-motion`. **Antes:** pedir vídeo/GIF ou descrição do movimento a quem desenhou |
| **Fila de aprovação de agendamentos** | Técnico e Coordenação                           | TODO. **Sem tela no Figma**, precisa de desenho. Os dados mock já existem: `getReservasPendentes()`. Aprovar/rejeitar com justificativa (tabela `aprovacoes`)                                                                                                                                                                                                                                                                                                                                 |
| **Painel da Coordenação**             | Coordenação                                     | Gestão de usuários **feita** (PR `feat/gestao-usuarios`, 10/11/2026). Relatórios gerenciais: TODO, **sem tela no Figma**                                                                                                                                                                                                                                                                                                                                                                      |
| **Reporte de avarias** (sem QR Code)  | A definir                                       | Backlog, **não garantido**: depende de conversa com a equipe de inventário da instituição. A tabela `ocorrencias` existe no banco                                                                                                                                                                                                                                                                                                                                                             |
| **Metas**                             | Técnico/Coordenação (nunca Docente)             | **Stand-by**: o time ainda discute se vai existir. Não produzir                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Wizard "Agendar Lab"                  | Docente                                         | **Em andamento** (10/11/2026). Base pronta (Stepper, Calendar, TimeRangePicker, regras e mocks). Plano de execução e lacunas do backend em [`ESTUDO_WIZARD_AGENDAMENTO.md`](./ESTUDO_WIZARD_AGENDAMENTO.md); especificação na seção 3.2 do [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md)                                                                                                                                                                                             |
| Começar / Finalizar aula e feedback   | Docente                                         | Depois do bloco C                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Solicitação de troca de horário       | Docente                                         | Depois do wizard                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Integração com o backend              | Todos                                           | Depois das telas: trocar o corpo das funções em `entities/*/api` pelas chamadas reais (seção 7)                                                                                                                                                                                                                                                                                                                                                                                               |

---

## 7. Como funciona o modo mock

- A chave `VITE_USE_MOCKS` é lida só em `frontend/src/shared/config/env.js`. Ela vem **ligada por padrão**; para usar o backend real, crie `frontend/.env.local` com `VITE_USE_MOCKS=false`.
- Com o mock ligado, o **login não precisa do backend**. Contas de teste (definidas em `frontend/src/features/login/api/loginUser.mock.js`):

  | Perfil      | Email                        | Senha                                       |
  | ----------- | ---------------------------- | ------------------------------------------- |
  | Coordenação | `coordenacao@serlabs.edu.br` | `coordenacao123` (a mesma do seed do banco) |
  | Docente     | `docente@serlabs.edu.br`     | `docente123`                                |
  | Técnico     | `tecnico@serlabs.edu.br`     | `tecnico123`                                |

- O cadastro mock só finge que deu certo: a conta criada **não** passa a existir no login mock.
- As funções de dados (`entities/reserva/api/reservaApi.js`, `entities/laboratorio/api/laboratorioApi.js`) ainda **sempre** usam o mock. Cada uma tem, em comentário, o endpoint previsto. Para conectar, troque o corpo da função mantendo o nome e o formato do retorno, e as telas não mudam.
- Os dados mock usam os mesmos nomes de campo do banco (`backend/db/schema.sql`), e as datas são relativas a hoje.
- Nos testes (Jest), `env.js` é trocado por `env.jest.js` (mock desligado) via `moduleNameMapper` no `package.json`, porque o Jest não entende `import.meta`.

---

## 8. Como puxar o design na hora de codar

Para cada frame, use `get_design_context` (MCP do Figma) com o node-id das tabelas da seção 1 para obter medidas, cores e assets exatos, e `get_variable_defs` para confirmar os tokens.
