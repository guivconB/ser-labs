# SERLabs - Sistema de Agendamento e Gestão de Laboratórios Acadêmicos

Bem-vindo ao repositório do **SERLabs**, um sistema projetado para resolver problemas graves de overbooking e melhorar a comunicação na reserva de laboratórios físicos (Saúde e TI) em ambientes acadêmicos.

Este repositório é estruturado como um **Monorepo** contendo os projetos de Frontend e Backend.

> **👋 Novo no time?**
> Antes de escrever sua primeira linha de código, é **obrigatório** ler o nosso [Guia de Onboarding e Desenvolvimento](./ONBOARDING.md).  
> Para subir e rodar a aplicação localmente (Banco + Backend + Frontend), siga o [Guia de Execução Local](./COMO_RODAR.md).  
> Para rodar e escrever testes, veja o [Guia de Testes](./TESTES.md).  
> Para entender o banco MySQL no Docker, conectar com Workbench/DBeaver e resolver problemas de porta, veja o [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md).

## 🎯 Escopo (MVP)
O objetivo principal é gerenciar a ocupação de laboratórios através de um sistema eficiente.

- **Incluído no Escopo:**
  - Painel de calendário interativo.
  - Formulários dinâmicos de reserva com lógicas condicionais.
  - Fluxo de aprovação (Coordenadores e Técnicos).
  - Inventário manual e descritivo das salas.
  - Sistema de reporte de avarias via leitura de QR Code nas bancadas.

- **Fora do Escopo:**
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
1. **Docente:** Visualiza o calendário e solicita reservas. Não possui permissão de aprovação.
2. **Técnico de Laboratório:** Avalia e aprova/rejeita reservas baseado no setup. Alimenta manualmente inventários.
3. **Coordenação:** Avalia reservas e extrai relatórios gerenciais de ocupação.
4. **Aluno:** Estritamente bloqueado de agendar laboratórios. Interage apenas via leitura de QR Code para reportar equipamentos quebrados.

## 🚨 Regras de Negócio Críticas
- **Antecedência de Reserva:**
  - Mínimo: 72 horas.
  - Máximo (Saúde): 15 dias de antecedência.
- **Lotação e Fracionamento (Saúde):** Lotação padrão de 35 alunos. Turmas maiores exigem fracionamento. Blocos duram 50 minutos.
- **Tempo de Setup (Buffer):** 5 minutos obrigatórios de intervalo técnico entre turmas contíguas.
- **Bloqueio em Massa:** É expressamente proibido agendar um semestre inteiro em um único lote.
- **Formulários Condicionais:**
  - **Saúde:** Exige disciplina, quantidade de alunos e Código PAP (Procedimento de Aula Prática).
  - **TI:** Fluxo simples (Professor, Laboratório, Data e Horário).

## 🔄 Workflow, Cultura e Git
- **Branching Model:** Branch `main` é protegida. Desenvolvimento em branches secundárias.
  - Prefixo semântico baseado no Trello: `feat/T12-tela-login`, `fix/T15-erro-calendario`.
- **Commits:** Bloqueados pelo Husky se falharem no linter, formatação ou testes.
- **Integração:** Exige Pull Request (PR) com documentação e aprovação. Nenhuma rota sobe sem Swagger atualizado.