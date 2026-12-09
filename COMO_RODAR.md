# 🚀 Guia de Execução Local: SERLabs (Frontend, Backend & Banco)

Este documento é o guia definitivo para qualquer desenvolvedor rodar o ambiente completo do **SERLabs** localmente do zero (Banco de Dados MySQL via Docker, API Backend em Node.js e Frontend em React/Vite).

---

## 🧭 1. Visão Geral: O que já temos implementado?

Com base nos merges mais recentes da branch `develop`, o repositório conta com:

| Camada             | Tecnologia                     | O que já está pronto                                                                                                                                                                                                                                                                                                                                         |
| :----------------- | :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Banco de Dados** | MySQL 8.0 (Docker)             | `backend/db/schema.sql` com as tabelas do sistema (`areas`, `usuarios`, `laboratorios`, `bancadas`, `equipamentos`, `reservas`, `paps`, `reserva_blocos`, `aprovacoes`, `ocorrencias`, multi-unidade, notificações, LGPD e auditoria) e carga automática via Docker Compose (schema e conta `ADMIN` padrão), mais o seed de homologação (`npm run db:seed`). |
| **Backend**        | Node.js + Express (ES Modules) | Arquitetura MVC (`routes`, `controllers`, `services`, `models`, `middlewares`), autenticação JWT com 4 perfis (`DOCENTE`, `TECNICO`, `COORDENACAO` e `ADMIN`), pool de conexões MySQL (`backend/src/config/db.js`), healthcheck `/api/health` (testa a conexão com o MySQL), Swagger interativo em `/api-docs` e validações de qualidade.                    |
| **Frontend**       | React 19 + Vite 8              | Arquitetura FSD (`app`, `pages`, `widgets`, `features`, `entities`, `shared`), rotas com `react-router-dom`, ambiente de testes unitários com Jest/Testing Library e auto-formatação.                                                                                                                                                                        |
| **Qualidade & CI** | Husky + ESLint + Prettier      | Trava de commit via `lint-staged` e scripts de varredura contra segredos (`scripts/verify.mjs`).                                                                                                                                                                                                                                                             |

---

## 🔑 2. A Questão do `.env` (Configuração Obrigatória)

Por questões de segurança, **arquivos `.env` reais nunca são versionados no Git**.  
O repositório traz os modelos prontos: `.env.example` (na raiz) e `backend/.env.example` (no backend).

O backend possui uma trava no arquivo `backend/src/config/db.js` que **derruba a aplicação se o `.env` não existir** ou não possuir `DB_USER` e `DB_PASSWORD`.

### Como criar os seus arquivos `.env`:

Abra o terminal na raiz do projeto (`ser-labs`) e execute:

```powershell
# 1. Cria o .env da raiz (usado pelo Docker Compose)
Copy-Item .env.example .env

# 2. Cria o .env do backend (usado pelo Node.js)
Copy-Item backend/.env.example backend/.env
```

> **Nota:** Os valores padrões dentro do `.env.example` já coincidem perfeitamente com os do Docker Compose (`DB_USER=serlabs_user`, `DB_PASSWORD=serlabs_password`, `DB_PORT=3306`, `DB_NAME=serlabs_db`). Não é necessário alterar nada para rodar localmente.

### Emails (opcional)

O backend envia emails de reserva (solicitação recebida, aprovada, rejeitada, cancelada) e de redefinição de senha. **Para rodar localmente não precisa configurar nada:** com `SMTP_HOST` vazio no `backend/.env`, nenhum email sai da sua máquina e o conteúdo aparece no terminal do backend (inclusive o link de "esqueci a senha", que dá para copiar de lá).

Para enviar de verdade, preencha `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` e `MAIL_FROM` com os dados do provedor (Gmail, Outlook, Mailtrap, Brevo...). `FRONTEND_URL` é o endereço usado nos links dos emails.

Os emails de reserva passam por uma fila no banco (`notification_outbox`): a rota registra o aviso junto com a reserva e o backend envia em seguida, a cada `NOTIFICACOES_INTERVALO_SEG` segundos (15 por padrão). Se o envio falhar, ele tenta de novo mais tarde.

Os modelos ficam em `backend/src/emails`: `layout.js` é o padrão visual de todos os emails e cada arquivo de `templates/` é um email. Para criar um novo, adicione o arquivo e registre em `backend/src/emails/index.js`.

### Outras variáveis do `backend/.env` (opcionais no ambiente local)

O `backend/.env.example` traz mais variáveis, todas com valor padrão que funciona localmente. Só mexa nelas ao configurar um ambiente de produção ou de homologação:

| Variável                                                                            | Para que serve                                                                                                                                                  |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RUN_NOTIFICATIONS_WORKER`                                                          | `true` (padrão) faz a própria API enviar os emails da fila. Com várias réplicas da API, deixe `false` nelas e `true` só no processo dedicado ao worker.         |
| `CORS_ORIGIN`                                                                       | Origens permitidas no CORS, separadas por vírgula (ex.: `https://serlabs.edu.br`). Vazio libera todas, o que só serve para desenvolvimento.                     |
| `STORAGE_DRIVER`                                                                    | `db` (padrão) grava PAPs e fotos de laboratório no MySQL. `s3` envia para um bucket S3, Cloudflare R2 ou MinIO.                                                 |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Dados do bucket, usados só com `STORAGE_DRIVER=s3`.                                                                                                             |
| `ALLOWED_EMAIL_DOMAINS`                                                             | Domínios de e-mail aceitos no cadastro, na edição e na importação CSV de usuários, separados por vírgula. Vazio usa o domínio da instituição que está no banco. |

O fuso horário vem da **unidade** (`unidades.timezone`); o `TZ` do ambiente (`America/Maceio` por padrão) só é usado como reserva.

### Instituição e unidade (multi-unidade)

O sistema é multi-instituição e multi-unidade: toda conta, laboratório, turma e reserva pertence a uma **unidade**. O `schema.sql` e o seed criam a instituição `SER` e a unidade `AJU` (Aracaju). Quem tem vínculo com mais de uma unidade escolhe a ativa no seletor do header, e o frontend envia o cabeçalho `X-Unidade-Id` em todas as chamadas. Unidades e instituições são criadas e editadas pelo perfil `ADMIN` na aba **Unidades** (tarefas #25 e #26 do [`PLANO_DE_TAREFAS.md`](./PLANO_DE_TAREFAS.md)); a Coordenação vê ali a própria unidade e gere os vínculos dela. No ambiente local já existe a conta `ADMIN` `administrador@serlabs.edu.br` / `admin123` (veja "Conta ADMIN" abaixo); para criar outra, rode `npm run admin:criar` em `backend/`.

> **⚠️ Tem MySQL instalado no Windows?** Então a porta `3306` já está ocupada por ele. Antes de subir o banco, troque para `DB_PORT=3308` **nos dois arquivos** (`.env` e `backend/.env`). Não use `3307`, que é do banco de testes. Explicação completa no [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md#-5-escolhendo-a-porta-do-banco).

---

## 📋 3. Pré-requisitos na sua Máquina

1. **Node.js** versão **20.19 ou superior** (recomendado: 22 LTS, definida no `.nvmrc`). Vite 8, Babel 8 e ESLint 10 não funcionam na Node 18.
2. **Docker Desktop** instalado e **iniciado** (o ícone do Docker precisa estar com o status _Running_ no Windows).

---

## ⚡ 4. Passo a Passo: Rodando Tudo Simultaneamente

Para rodar todo o ecossistema, o fluxo recomendado é: **Instalação das dependências (1ª vez) ➔ Banco de Dados ➔ Backend ➔ Frontend**.

### 📦 Passo 0: Instalar as Dependências (Apenas na 1ª vez que clonar)

Se você acabou de clonar o repositório, instale as dependências de cada camada para evitar erros de `nodemon` ou `vite` não encontrados:

```powershell
# 1. Na raiz (ativa o Husky e scripts de verificação)
npm install

# 2. No backend (instala Express, MySQL2, JWT, Bcrypt, etc.)
cd backend
npm install
cd ..

# 3. No frontend (instala React 19, Vite, React Router DOM, Jest, etc.)
cd frontend
npm install
cd ..
```

---

### 🐳 Passo 1: Iniciar o Banco de Dados (Docker)

Na raiz do repositório (`ser-labs`), abra um terminal e rode:

```powershell
docker compose up -d
```

_(Se estiver em versões mais antigas do Docker CLI, use `docker-compose up -d`)_

- O Docker vai baixar a imagem do MySQL 8.0, criar o container `serlabs-mysql` e, **só se o volume for novo**, executar automaticamente o `backend/db/schema.sql` e o `backend/db/seeds/admin-padrao.sql`.
- Para verificar se o banco está saudável e rodando:
  ```powershell
  docker compose ps
  ```
  Na coluna de portas, `0.0.0.0:3308->3306/tcp` quer dizer que o banco está na porta **3308** do seu PC. É essa porta que você usa no Workbench/DBeaver.
- Para conectar com Workbench ou DBeaver, rodar SQL de dentro do container ou entender o que o Docker está fazendo, veja o [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md).

#### 🌱 Contas padrão e dados de teste (seeds)

Os dados iniciais vêm de três lugares. Nenhum deles apaga nada, e o seed pode rodar quantas vezes você quiser:

| De onde vem                                                                                  | Quando roda                                                                                           | O que cria                                                                                                                                                       |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`backend/db/schema.sql`](./backend/db/schema.sql)                                           | Sozinho, no `docker compose up` com volume novo                                                       | Tabelas, instituição `SER`, unidade `AJU` (Aracaju, fuso `America/Maceio`), áreas `SAUDE` e `TI` e a conta da **Coordenação**                                    |
| [`backend/db/seeds/admin-padrao.sql`](./backend/db/seeds/admin-padrao.sql)                   | Sozinho, no `docker compose up` com volume novo (logo depois do schema) e também no `npm run db:seed` | A conta **`ADMIN`** padrão                                                                                                                                       |
| [`backend/db/seeds/homologacao.sql`](./backend/db/seeds/homologacao.sql) (`npm run db:seed`) | Só quando você roda o comando                                                                         | Docentes, Técnicos, 9 turmas, 8 laboratórios (6 de Saúde e 2 de TI) com equipamentos operacionais e em manutenção, e o vínculo de cada conta com a unidade `AJU` |

Com o banco no ar e o `backend/.env` configurado, carregue o seed:

```powershell
cd backend
npm run db:seed
```

Depois disso, estas são **todas as contas do ambiente local**, todas na unidade `AJU` e sem troca de senha obrigatória:

| Perfil        | Conta                          | Senha            | Origem             | Para quê                                                                           |
| ------------- | ------------------------------ | ---------------- | ------------------ | ---------------------------------------------------------------------------------- |
| `COORDENACAO` | `coordenacao@serlabs.edu.br`   | `coordenacao123` | `schema.sql`       | Gestão de usuários, turmas, laboratórios, relatórios e histórico de atividades     |
| `ADMIN`       | `administrador@serlabs.edu.br` | `admin123`       | `admin-padrao.sql` | Administrador do sistema: unidades, instituições e todos os módulos de gestão      |
| `DOCENTE`     | `docente@serlabs.edu.br`       | `docente123`     | `npm run db:seed`  | Docente com 6 turmas ativas (Saúde e TI, de 30 a 71 alunos) e 1 inativa            |
| `DOCENTE`     | `docente2@serlabs.edu.br`      | `docente123`     | `npm run db:seed`  | Outro Docente (2 turmas), para testar o 403 em reserva alheia e a troca de horário |
| `TECNICO`     | `tecnico@serlabs.edu.br`       | `tecnico123`     | `npm run db:seed`  | Técnico de Saúde, turno da noite (só vê e decide reservas de Saúde)                |
| `TECNICO`     | `tecnico.ti@serlabs.edu.br`    | `tecnico123`     | `npm run db:seed`  | Técnico de TI, turno da noite                                                      |

> As senhas são públicas: **nada disso vai para produção**. O `npm run db:seed` se recusa a rodar com `NODE_ENV=production`, e a conta `ADMIN` padrão fica fora do `schema.sql` de propósito.

Turmas criadas pelo seed, úteis para testar o fracionamento de Saúde (lotação 35):

| Docente     | Turma       | Curso / disciplina                             | Alunos | Por que existe                      |
| ----------- | ----------- | ---------------------------------------------- | :----: | ----------------------------------- |
| `docente@`  | `FAR060NNA` | Farmácia / Farmacotécnica                      |   30   | Cabe em 1 grupo                     |
| `docente@`  | `ENF030TNA` | Enfermagem / Semiologia e Semiotécnica         |   35   | Exatamente a lotação (1 grupo)      |
| `docente@`  | `FIS040MNA` | Fisioterapia / Cinesioterapia                  |   36   | Passa por 1 aluno (2 grupos)        |
| `docente@`  | `CC040NNA`  | Ciência da Computação / Banco de Dados         |   45   | TI (não fraciona)                   |
| `docente@`  | `BIO020MNA` | Biomedicina / Anatomia Humana                  |   70   | 2 grupos                            |
| `docente@`  | `VET050TNA` | Medicina Veterinária / Patologia Clínica       |   71   | 3 grupos                            |
| `docente@`  | `FAR070INA` | Farmácia / Bromatologia                        |   28   | **Inativa** (não aparece no Wizard) |
| `docente2@` | `ENF020MNA` | Enfermagem / Fundamentos de Enfermagem         |   32   | Turma do segundo Docente            |
| `docente2@` | `SI050NNA`  | Sistemas de Informação / Redes de Computadores |   38   | Turma de TI do segundo Docente      |

##### Recomeçar o banco do zero com todas as contas

Útil quando o seu banco está bagunçado ou muito antigo. **⚠️ Apaga todos os dados locais:**

```powershell
docker compose down -v
docker compose up -d
cd backend
npm run db:seed
```

O `up -d` com volume novo roda o `schema.sql` e o `admin-padrao.sql`; o `db:seed` completa o resto. Para atualizar sem apagar nada, use as migrations (aviso abaixo).

> **Banco criado antes de 12/11/2026?** Os nomes "Saúde", "Tecnologia da Informação" e "Coordenação Geral" foram gravados com acento quebrado (`SaÃºde`). Corrija com a migration abaixo (funciona no PowerShell, não apaga dados):
>
> ```powershell
> docker cp backend/db/migrations/2026-11-12_corrige_acentos_dados_iniciais.sql serlabs-mysql:/tmp/migration.sql
> docker exec serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER serlabs_db < /tmp/migration.sql'
> ```
>
> O mesmo comando serve para as outras migrations de `backend/db/migrations/`, trocando o nome do arquivo. Aplique **só as que ainda não rodaram no seu banco**, na ordem do nome, e veja o que cada uma faz no [`README` das migrations](./backend/db/migrations/README.md).

#### 🛡️ Conta ADMIN

No ambiente local já existe uma conta `ADMIN` pronta, sem precisar digitar nada:

- **E-mail:** `administrador@serlabs.edu.br`
- **Senha:** `admin123`

Ela é criada sozinha no `docker compose up` quando o volume do banco é novo (o `docker-compose.yml` roda o [`backend/db/seeds/admin-padrao.sql`](./backend/db/seeds/admin-padrao.sql) logo depois do `schema.sql`). Se o seu volume já existia, rode `npm run db:seed` em `backend/`, que também cria essa conta sem duplicar nada. A senha é pública, então essa conta **não vai para produção**: ela não está no `schema.sql`.

Como toda conta `ADMIN`, ela não tem vínculo em `usuario_unidades`: atravessa todas as instituições e unidades e não aparece para os outros perfis (nem na lista de usuários, nem nos vínculos, nem no histórico de atividades).

Para criar outro administrador (por exemplo, em produção), com entrada mascarada de senha temporária e troca obrigatória no primeiro acesso:

```powershell
cd backend
npm run admin:criar
# ou, sem perguntas de nome e e-mail:
npm run admin:criar -- --nome "Fulano de Tal" --email fulano@serlabs.edu.br
```

O e-mail precisa ser de um domínio institucional (o da instituição no banco ou os de `ALLOWED_EMAIL_DOMAINS`), e a migration `2026-11-26_perfil_admin.sql` precisa estar aplicada em bancos antigos.

#### 👥 Criando outros usuários

Não existe cadastro público (`/registrar` dá 404). Fora o `ADMIN`, as contas novas são criadas por quem tem gestão de usuários (**Coordenação** ou **Admin**), na aba **Gestão → Usuários**:

- **Um por vez:** botão **+ Novo usuário**, com nome, e-mail institucional, perfil (`DOCENTE`, `TECNICO` ou `COORDENACAO`), matrícula opcional e os campos do perfil (curso do Docente, turno e área do Técnico, setor da Coordenação). O sistema mostra uma **senha temporária**: copie e entregue à pessoa. No primeiro login ela é obrigada a trocar a senha em `/trocar-senha`.
- **Em lote:** botão **Importar CSV** (`POST /api/users/import`), com o cabeçalho `nome,email,perfil,matricula,area_id,turno,curso_vinculado,setor`. Cada linha válida vira uma conta com senha temporária; as linhas com erro aparecem num relatório no final, sem travar as outras.
- **Editar depois:** a Coordenação edita nome, e-mail, perfil, matrícula, curso, setor, turno e área (tarefa #41). O backend recusa com `409` mudanças perigosas, como a Coordenação mudar o próprio perfil ou um Docente com turmas ativas ou reservas futuras virar outro perfil.

Nenhuma rota da API cria ou promove alguém a `ADMIN`: para isso só existe o `npm run admin:criar`.

---

### 🟢 Passo 2: Iniciar o Servidor Backend (Node.js)

Abra um **segundo terminal** (ou uma nova aba no VS Code) e execute:

```powershell
cd backend
npm run dev
```

- O `nodemon` iniciará o servidor com _hot-reload_ na porta `3000`.
- Você verá no terminal:
  ```text
  Server running on port 3000
  Swagger docs available at http://localhost:3000/api-docs
  ```
- **Teste no Navegador:**
  - Documentação Swagger: [http://localhost:3000/api-docs](http://localhost:3000/api-docs)
  - Healthcheck: [http://localhost:3000/api/health](http://localhost:3000/api/health)

> **👤 Testando as rotas protegidas no Swagger:** envie um `POST /api/users/login` com qualquer conta da [tabela de contas padrão](#-contas-padrão-e-dados-de-teste-seeds) (por exemplo, `coordenacao@serlabs.edu.br` / `coordenacao123`, que existe mesmo sem o seed), copie o token e cole em **Authorize**. Para agir numa unidade específica, mande também o cabeçalho `X-Unidade-Id` (a unidade padrão é `1`).

> **⚡ Atalho no Windows:** o [`iniciar-serlabs.bat`](./iniciar-serlabs.bat) na raiz abre três terminais de uma vez (Docker, backend e frontend). Ele não instala dependências, não cria os `.env` nem roda o seed: faça os Passos 0 a 2 pelo menos uma vez antes.

---

### ⚛️ Passo 3: Iniciar o Frontend (React / Vite)

Abra um **terceiro terminal** e execute:

```powershell
cd frontend
npm run dev
```

- O Vite subirá a aplicação em milissegundos.
- **Teste no Navegador:**
  - Aplicação React: [http://localhost:5173](http://localhost:5173)
  - Login: [http://localhost:5173/login](http://localhost:5173/login) → depois de entrar, você vai para o painel do seu perfil (`/painel`).

> ⚠️ **Atenção:** O frontend opera **exclusivamente com o backend real** (todo mock foi eliminado). O frontend **não sobe útil sem o backend no ar e o seed executado**. Sem o backend rodando na porta 3000, as telas exibirão estado de erro com a opção "Tentar de novo" (nunca dados falsos).
>
> O Vite encaminha automaticamente as requisições `/api` para `http://localhost:3000` via proxy reverso (veja `frontend/vite.config.js`).

#### ✅ Checklist de homologação E2E (backend real)

0. **Banco já existente?** Aplique as migrations pendentes em `backend/db/migrations/`, em ordem de nome (o `schema.sql` só roda na criação do volume).
1. Suba o MySQL (`docker compose up -d`), carregue os dados de teste (`npm run db:seed` em `backend/`, veja "Contas padrão e dados de teste" no Passo 1) e suba o backend (`npm run dev` em `backend/`).
   > As contas `docente@`, `docente2@`, `tecnico@` e `tecnico.ti@`, os laboratórios e as turmas **existem no banco após o seed**. Sem ele, só entram a Coordenação e o `ADMIN` padrão, e o Wizard do Docente não mostra turmas.
2. Suba o frontend com `npm run dev` e abra [http://localhost:5173/login](http://localhost:5173/login).

##### A. Gestão de Usuários (Coordenação)

3. Entre com a Coordenação seed: `coordenacao@serlabs.edu.br` / `coordenacao123`.
4. Abra **Gestão → Usuários**: a lista vem do banco, com a **Área** e a tag **Matrícula** preenchidas. A conta `ADMIN` não aparece.
5. Crie um **Técnico** escolhendo área e turno; copie a **senha temporária** exibida.
6. Edite o usuário recém-criado: nome, e-mail, matrícula, turno e área (tarefa #41). Tente mudar o perfil do `docente@serlabs.edu.br`: como ele tem turmas ativas, o backend responde 409 e a mensagem traz as quantidades.
7. Desative o usuário pela tabela. Em outra janela anônima, entre com ele antes de desativar e, depois, repita qualquer ação: a próxima requisição deve responder 401 e o app volta para `/login?expirado=true` com o aviso de sessão expirada.
8. Entre com o técnico criado usando a senha temporária: o app abre `/trocar-senha` e bloqueia o resto até a senha ser trocada. O bloqueio também vale no backend: com o token dessa conta, qualquer outra rota da API (ex.: `GET /api/users`) responde 403 com `code: PASSWORD_CHANGE_REQUIRED`; só `PUT /api/users/me/password` funciona. Depois da troca, o painel abre normalmente e o login com a senha nova funciona.
9. Confirme que `/registrar` cai na página 404 e que a tela de login não tem mais o link "Primeira vez?" (não existe cadastro público).

##### B. Agendamento pelo Wizard (Docente) — envio completo (W10)

10. Entre como **Docente** (`docente@serlabs.edu.br` / `docente123`).
11. Em **Meus Laboratórios**, clique em `+ Agendar Lab`:
    - Envie um pedido em TI (turma `CC040NNA`);
    - Envie um pedido em Saúde com ou sem upload de arquivo PAP (opcional; quando enviado, PDF, PNG ou JPG até 5 MB) e código opcional;
    - Teste uma turma com fracionamento em múltiplos grupos, como `BIO020MNA` (70 alunos, 2 grupos), alterando o horário do grupo 2 para um horário diferente do sugerido automaticamente.
12. Confira no banco (`SELECT codigo, status FROM reservas` e `SELECT * FROM reserva_blocos`) que os pedidos foram gravados com `PENDENTE`, código `TI-AAAA-NNNNN` / `SAU-AAAA-NNNNN`, arquivo gravado na tabela `paps` e os horários individualizados por grupo.

##### C. Fila de Aprovações, Painel do Docente e Relatórios (Integrados)

13. **Técnico de Saúde** (`tecnico@serlabs.edu.br` / `tecnico123`):
    - A aba **Aprovações** lista apenas pedidos de Saúde e permite filtrar por status (Pendentes por padrão, Aprovadas, Rejeitadas, Canceladas, Todas);
    - Abra o modal de detalhes/decisão de um pedido de Saúde e baixe a PAP anexada;
    - Aprove um pedido (justificativa opcional);
    - Tente rejeitar outro sem justificativa (o sistema bloqueia); preencha a justificativa e confirme a rejeição;
    - **Conflito de horário:** crie um pedido no Wizard e depois outro no mesmo horário e laboratório. O **segundo recebe 409 já no envio**, porque o `POST` checa conflito com pedidos pendentes e aprovados. Por isso não existem dois pedidos pendentes para o mesmo horário, e o 409 na hora de aprovar só acontece em casos raros.
14. **Técnico de TI** (`tecnico.ti@serlabs.edu.br` / `tecnico123`):
    - A aba **Aprovações** lista apenas pedidos da área de TI.
15. **Docente** (`docente@serlabs.edu.br`):
    - O carrossel e a aba Histórico mostram os status atualizados de cada bloco;
    - No modal **Detalhes da Reserva**, clique em **Cancelar Reserva** e confirme no `ConfirmDialog` (se a reserva aprovada estiver a menos de 24 horas do início, o backend retornará 409 com a mensagem informativa exibida ao usuário);
    - Para reservas aprovadas do dia, os botões Começar aula e Finalizar aula acionam as rotas reais (`POST /api/reserva-blocos/:id/inicio` e `POST /api/reserva-blocos/:id/fim`), abrindo em seguida o modal de avaliação pós-aula (`POST /api/feedbacks`).
16. **Outro Docente** (`docente2@serlabs.edu.br` / `docente123`):
    - Tentar consultar ou interagir com reservas pertencentes a outro docente retorna HTTP 403 Forbidden.
17. **Coordenação**, abas **Laboratórios**, **Turmas** e **Relatórios**:
    - Em **Laboratórios**: criar, editar, desativar e reativar laboratórios, visualizando a lista de equipamentos cadastrados (operacionais e em manutenção);
    - Em **Turmas**: listar, buscar, filtrar, criar, editar, desativar e reativar turmas, com exibição do docente responsável e suporte a busca por código, curso, disciplina ou líder;
    - Em **Relatórios**: visualize a taxa de ocupação do mês, horas reservadas, docentes mais frequentes, horários de pico, métricas gerenciais e realize o download da planilha pelo botão **Exportar CSV**.
18. **Minha conta** (todos os perfis):
    - Visualizar os dados cadastrais e realizar a alteração de senha de acesso.

##### D. Troca de horário entre Docentes

19. Com o **Docente** (`docente@serlabs.edu.br`) e o **Docente 2** (`docente2@serlabs.edu.br`), deixe uma reserva **aprovada** de cada um no mesmo laboratório, com mais de 72 h de antecedência.
20. Como Docente, abra o Wizard, vá até o horário ocupado do outro professor e use a ação de troca (`↻`): peça o horário só pedindo (**cessão**) ou oferecendo um horário aprovado seu (**troca mútua**).
21. Entre com o outro Docente: o pedido aparece no **sino** do header, em solicitações recebidas. Aceite, recuse ou deixe expirar e confira que, ao aceitar, os blocos mudam de dono (ou, na cessão, vira uma reserva nova já aprovada). Quem pediu pode **cancelar** o pedido enquanto ele estiver pendente. Não há aval do Técnico.

##### E. Notificações, equipamentos, unidades e importação

22. **Notificações:** faça uma ação que gere aviso (criar, aprovar ou rejeitar uma reserva, pedir uma troca). O sino mostra o contador e a lista; marque uma como lida e use **marcar todas como lidas**.
23. **Equipamentos** (Técnico ou Coordenação): em **Laboratórios**, abra os equipamentos de um laboratório, crie, edite e exclua. Equipamento com ocorrência registrada é só inativado.
24. **Usuários (Coordenação):** use **Importar CSV** (relatório de linhas com erro ao final) e **Reativar** em um usuário desativado.
25. **Relatórios (Coordenação):** troque o período entre 1, 3 e 6 meses e exporte o CSV; o nome do arquivo traz a faixa de meses.
26. **Unidade:** com um usuário vinculado a mais de uma unidade, troque a unidade ativa no header e confira que as telas recarregam só com os dados dela. O seed só cria a unidade `AJU`; para ter uma segunda, siga o roteiro F.

##### F. Administrador do sistema e histórico de atividades

27. Entre como **Admin** (`administrador@serlabs.edu.br` / `admin123`). Ele vê Painel ao vivo, Gestão e Relatórios, mas não tem Agendamentos: não solicita, aprova nem troca reservas.
28. Em **Gestão → Unidades**, crie uma unidade nova (e, se quiser, uma instituição) e depois vincule a ela um usuário que já existe, como o `docente2@serlabs.edu.br`. Entre com ele: o seletor de unidade aparece no header.
29. Tente desativar a unidade `AJU`: como ela tem vínculos de usuário ativos (e, depois dos roteiros acima, reservas futuras), o backend responde 409 explicando o motivo.
30. Em **Gestão → Histórico de atividades** (Admin ou Coordenação), confira os logins, as reservas e as edições feitas nos roteiros acima, com o resultado (`SUCESSO` ou `FALHA`), filtre por usuário e exporte o CSV. Entrando como Coordenação, as ações do `ADMIN` não aparecem.

---

## 📌 5. Mapa de Portas e Serviços Locais

| Serviço              | Endereço Local                                                             | Descrição                                                                         |
| :------------------- | :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| **Frontend (React)** | `http://localhost:5173`                                                    | Interface gráfica do SERLabs                                                      |
| **Backend (API)**    | `http://localhost:3000`                                                    | Servidor Node.js / Express                                                        |
| **Swagger UI**       | `http://localhost:3000/api-docs`                                           | Documentação interativa das rotas da API                                          |
| **MySQL (Database)** | `127.0.0.1:<DB_PORT>` (padrão `3306`; `3308` se você tem MySQL no Windows) | Banco de dados de desenvolvimento (`serlabs_db`)                                  |
| **MySQL de testes**  | `127.0.0.1:3307`                                                           | Banco dos testes de integração (`serlabs_test`), só sobe com `npm run db:test:up` |

---

## 🛑 6. Como Parar os Serviços

- **Frontend / Backend:** No terminal correspondente, pressione `Ctrl + C` e confirme com `S` (ou `Y`).
- **Banco de Dados (Docker):** Na raiz do projeto, execute:
  ```powershell
  docker compose down
  ```
  O `down` remove o container, mas **mantém os dados** (eles ficam no volume `mysql_data`). Para só pausar o banco, use `docker compose stop`.
  > **⚠️ `docker compose down -v` apaga todos os dados do banco local** (o `-v` remove o volume). Use só quando quiser recomeçar do zero e reexecutar o `schema.sql`. Veja alternativas que não apagam nada na [seção 8 do Guia do Banco](./BANCO_DE_DADOS.md#-8-o-schemasql-e-o-volume-de-dados).

---

## 🛠️ 7. Resolução de Problemas Comuns (Troubleshooting)

> Problemas com o banco de dados? O [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md) tem um roteiro de diagnóstico completo, com a explicação de cada comando e de cada saída.

### 1. `docker : O termo 'docker' não é reconhecido...`

- **Causa:** O Docker Desktop não está instalado ou não foi aberto antes de rodar o comando.
- **Solução:** Abra o programa Docker Desktop no Windows e aguarde a mensagem de que o engine está ativo antes de rodar o comando no terminal.

### 2. `Error: Defina DB_USER e DB_PASSWORD no backend/.env`

- **Causa:** Você tentou rodar o backend sem ter criado o arquivo `backend/.env`.
- **Solução:** Execute `Copy-Item backend/.env.example backend/.env` e inicie o backend novamente.
- O backend procura esse arquivo pela localização do código, então também funciona se o comando for iniciado na raiz do repositório. Confira se `DB_USER` e `DB_PASSWORD` estão preenchidos no arquivo.

### 3. Porta 3306 já está em uso (`port is already allocated`)

- **Causa:** Você já tem um MySQL instalado diretamente no Windows rodando como serviço de fundo (normalmente `MySQL80`).
- **Solução recomendada:** troque a porta do banco de desenvolvimento para `3308` definindo `DB_PORT=3308` no `.env` da raiz (lido pelo Docker Compose) **e** no `backend/.env` (lido pelo backend). Depois rode `docker compose up -d` e reinicie o backend. Não precisa editar o `docker-compose.yml` nem parar o MySQL do Windows.
- **Alternativa:** parar o serviço `MySQL80` no `services.msc`. Lembre que outros projetos seus podem depender dele.
- **Atenção:** não use `3307`. Essa porta já é do banco de testes (`db-test`), e os dois bancos colidiriam ao rodar os testes de integração. Se precisar mudar a porta do banco de testes, use `TEST_DB_PORT` (veja o [`TESTES.md`](TESTES.md)).
- Como descobrir quem está usando a porta (`netstat` + `tasklist`): [seção 5 do Guia do Banco](./BANCO_DE_DADOS.md#-5-escolhendo-a-porta-do-banco).

### 4. O Workbench/DBeaver mostra `sakila`, `world`, `sys` (ou bancos de outros projetos) e não mostra o `serlabs_db`

- **Causa:** Você conectou no MySQL instalado no Windows, que atende na `3306`, e não no container.
- **Solução:** Conecte em `127.0.0.1` na porta do `DB_PORT` (ex.: `3308`). Confira a porta real com `docker ps`. No DBeaver, ajuste também `allowPublicKeyRetrieval=true` e `useSSL=false` em _Driver properties_. Passo a passo na [seção 7 do Guia do Banco](./BANCO_DE_DADOS.md#-7-conectando-com-workbench-dbeaver-e-terminal).

### 5. As tabelas do banco não foram criadas

- **Causa:** O Docker só executa scripts de inicialização (`schema.sql`) quando o volume `mysql_data` é criado pela primeiríssima vez. Se o container já tinha sido iniciado antes do schema existir, ele pula a inicialização.
- **Solução sem perder dados:** se o `serlabs_db` existe mas está **vazio**, rode o script na mão:
  ```powershell
  docker exec serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER serlabs_db < /docker-entrypoint-initdb.d/01-schema.sql'
  ```
- **Solução apagando os dados:** `docker compose down -v` (o `-v` apaga o volume antigo, **e com ele todos os dados**) e em seguida `docker compose up -d`.
- Depois, rode `npm run db:seed` em `backend/` para criar a conta `ADMIN` padrão e os dados de teste.

### 6. `Email ou senha inválidos` com `docente@`, `tecnico@` ou `administrador@`

- **Causa 1:** o seed ainda não rodou nesse banco. A Coordenação vem do `schema.sql`, mas Docentes e Técnicos só existem depois do `npm run db:seed`, e o `ADMIN` padrão só nasce sozinho em volumes criados do zero (num volume antigo, ele também vem do seed).
- **Causa 2:** o backend está olhando outro MySQL. Se você tem MySQL no Windows e o `DB_PORT` do `backend/.env` não bate com o do `.env` da raiz, o seed e o login caem no banco errado.
- **Solução:** confira as duas portas e rode `npm run db:seed` em `backend/`. Ele não duplica nada nem sobrescreve senhas que você já trocou.

### 7. Outros problemas com o banco

`Access denied`, `ECONNREFUSED`, `Public Key Retrieval is not allowed`, container em `Restarting` e outros: veja o [roteiro de diagnóstico](./BANCO_DE_DADOS.md#-9-roteiro-de-diagnóstico-passo-a-passo) e a [lista de problemas comuns](./BANCO_DE_DADOS.md#-10-problemas-comuns-e-soluções) do Guia do Banco.
