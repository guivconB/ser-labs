# SERLabs - Sistema de Agendamento e Gestão de Laboratórios Acadêmicos

Bem-vindo ao repositório do **SERLabs**, um sistema projetado para resolver problemas graves de overbooking e melhorar a comunicação na reserva de laboratórios físicos (Saúde e TI) em ambientes acadêmicos.

Este repositório é estruturado como um **Monorepo** contendo os projetos de Frontend e Backend.

> **👋 Novo no time?**
> Antes de escrever sua primeira linha de código, é **obrigatório** ler o nosso [Guia de Onboarding e Desenvolvimento](./ONBOARDING.md).  
> Para subir e rodar a aplicação localmente (Banco + Backend + Frontend), siga o [Guia de Execução Local](./COMO_RODAR.md).  
> Para rodar e escrever testes, veja o [Guia de Testes](./TESTES.md).  
> Para entender o banco MySQL no Docker, conectar com Workbench/DBeaver e resolver problemas de porta, veja o [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md).  
> O que ainda falta no backend (o que já foi entregue, pendências, decisões de arquitetura e endpoints) está no [Backlog do Backend](./BACKLOG_BACKEND.md).  
> A lista numerada de tarefas feitas e em aberto está no [Plano de Tarefas](./PLANO_DE_TAREFAS.md).  
> Para a conformidade com a LGPD (consentimento e direitos do titular), veja o [Guia da LGPD](./LGPD.md); para acessibilidade e VLibras, o [Guia de Acessibilidade](./ACESSIBILIDADE.md).

## 🎯 Escopo (MVP)

O objetivo principal é gerenciar a ocupação de laboratórios através de um sistema eficiente.

- **Incluído no Escopo:**
  - Painel de calendário interativo.
  - Formulários dinâmicos de reserva com lógicas condicionais.
  - Fluxo de aprovação (Coordenadores e Técnicos).
  - Inventário manual e descritivo das salas.
  - Painel ao vivo para Técnicos e Coordenação acompanharem todos os laboratórios (em aula ou livres).
  - _(Backlog, a confirmar com a equipe de inventário)_ Reporte de avarias, sem QR Code.

- **Fora do Escopo:**
  - Acesso de alunos (o aluno não usa o sistema).
  - Leitura de QR Code.
  - Varredura automática de rede (ex: GLPI).
  - Aplicativo mobile nativo.
  - Clínicas externas de atendimento ao público.

## 🛠 Arquitetura e Stack Tecnológica

### Frontend

- **Tecnologia:** React.js (via Vite) com JavaScript.
- **Arquitetura:** FSD (Feature-Sliced Design).
  - `app/`: Configurações globais (rotas, providers).
  - `pages/`: Telas e páginas inteiras.
  - `widgets/`: Blocos compostos e independentes.
  - `features/`: Ações e fluxos de negócio.
  - `entities/`: Entidades principais do domínio.
  - `shared/`: UI kit, utilitários, API hooks e estilos globais.

### Backend

- **Tecnologia:** Node.js com JavaScript.
- **Arquitetura:** Padrão MVC (Model-View-Controller).
- **Banco de Dados:** MySQL (relacional).

### Ferramentas e Qualidade

- **Docker / Docker Compose:** Para banco de dados e ambiente local.
- **Swagger:** Documentação obrigatória da API.
- **Jest:** Testes automatizados para regras críticas de negócio.
- **ESLint + Prettier + Husky + lint-staged:** Padronização rigorosa e bloqueio de commits fora do padrão.

## 👥 Atores e Permissões

Todos os perfis têm configurações e notificações.

1. **Docente:** Solicita agendamentos de laboratório e vê o próprio histórico. Não possui permissão de aprovação.
2. **Técnico de Laboratório:** Acompanha todos os laboratórios no painel ao vivo, avalia e aprova/rejeita reservas baseado no setup e alimenta manualmente os inventários.
3. **Coordenação:** Tem **todos os privilégios do Técnico** e, além disso, extrai relatórios gerenciais de ocupação e gerencia usuários.

> O **aluno não participa do sistema**: não tem cadastro nem acesso. Detalhes das decisões de produto e do frontend: [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md).

## 🚨 Regras de Negócio Críticas

- **Antecedência de Reserva:**
  - Mínimo: 72 horas (Saúde e TI).
  - Máximo: 15 dias de antecedência (Saúde e TI — decisão da PO Q-W9).
- **Lotação e Fracionamento (Saúde):** Lotação padrão de 35 alunos (ou limite do laboratório). Turmas maiores exigem fracionamento automático em grupos. Blocos duram 50 minutos.
- **Tempo de Setup (Buffer):** 5 minutos obrigatórios de intervalo técnico entre turmas contíguas e entre grupos da mesma turma.
- **Bloqueio em Massa:** É expressamente proibido agendar um semestre inteiro em um único lote.
- **Formulários Condicionais:**
  - **Saúde:** Seleção da turma cadastrada (disciplina e alunos automáticos), fracionamento se exceder a lotação, anexo de arquivo PAP (Procedimento de Aula Prática: PDF, JPG ou PNG até 5 MB) obrigatório e código/título opcional.
  - **TI:** Seleção da turma cadastrada, laboratório, data e horário (duração livre).

## 🔄 Workflow, Cultura e Git

- **Branching Model:** Branch `main` é protegida. Desenvolvimento em branches secundárias.
  - Prefixo semântico baseado no Trello: `feat/T12-tela-login`, `fix/T15-erro-calendario`.
- **Commits:** Bloqueados pelo Husky se falharem no linter, formatação ou testes.
- **Integração:** Exige Pull Request (PR) com documentação e aprovação. Nenhuma rota sobe sem Swagger atualizado.
