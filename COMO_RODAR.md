# 🚀 Guia de Execução Local: SERLabs (Frontend, Backend & Banco)

Este documento é o guia definitivo para qualquer desenvolvedor rodar o ambiente completo do **SERLabs** localmente do zero (Banco de Dados MySQL via Docker, API Backend em Node.js e Frontend em React/Vite).

---

## 🧭 1. Visão Geral: O que já temos implementado?

Com base nos merges mais recentes da branch `develop` (incluindo o PR #3 de Modelagem de Banco), o repositório conta com:

| Camada             | Tecnologia                     | O que já está pronto                                                                                                                                                                                                                               |
| :----------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Banco de Dados** | MySQL 8.0 (Docker)             | `backend/db/schema.sql` com 10 tabelas completas (`areas`, `usuarios`, `laboratorios`, `bancadas` com UUID para QR Code, `equipamentos`, `reservas`, `paps`, `reserva_blocos`, `aprovacoes`, `ocorrencias`) e carga automática via Docker Compose. |
| **Backend**        | Node.js + Express (ES Modules) | Arquitetura MVC inicial, pool de conexões MySQL (`backend/src/config/db.js`), rota de teste `/api/hello`, Swagger interativo em `/api-docs` e validações de qualidade.                                                                             |
| **Frontend**       | React 19 + Vite 8              | Arquitetura FSD (`app`, `pages`, `widgets`, `features`, `entities`, `shared`), rotas com `react-router-dom`, ambiente de testes unitários com Jest/Testing Library e auto-formatação.                                                              |
| **Qualidade & CI** | Husky + ESLint + Prettier      | Trava de commit via `lint-staged` e scripts de varredura contra segredos (`scripts/verify.mjs`).                                                                                                                                                   |

---

## 🔑 2. A Questão do `.env` (Configuração Obrigatória)

Por questões de segurança, **arquivos `.env` reais nunca são versionados no Git**.  
O seu colega que modelou o banco de dados já deixou templates prontos: `.env.example` (na raiz) e `backend/.env.example` (no backend).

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

- O Docker vai baixar a imagem do MySQL 8.0, criar o container `serlabs-mysql` e executar automaticamente o `backend/db/schema.sql` na inicialização.
- Para verificar se o banco está saudável e rodando:
  ```powershell
  docker compose ps
  ```
  Na coluna de portas, `0.0.0.0:3308->3306/tcp` quer dizer que o banco está na porta **3308** do seu PC. É essa porta que você usa no Workbench/DBeaver.
- Para conectar com Workbench ou DBeaver, rodar SQL de dentro do container ou entender o que o Docker está fazendo, veja o [Guia do Banco de Dados e do Docker](./BANCO_DE_DADOS.md).

#### 🌱 Dados de teste para o modo real (seed de homologação)

O `schema.sql` só cria a conta da Coordenação. Para testar o sistema de ponta a ponta com o backend real (Docente agenda, Técnico aprova), carregue o seed com o banco no ar e o `backend/.env` configurado:

```powershell
cd backend
npm run db:seed
```

Ele cria, sem apagar nem duplicar nada (pode rodar quantas vezes quiser):

| Conta                       | Senha        | Para quê                                                                |
| --------------------------- | ------------ | ----------------------------------------------------------------------- |
| `docente@serlabs.edu.br`    | `docente123` | Docente com 6 turmas ativas (Saúde e TI, de 30 a 71 alunos) e 1 inativa |
| `docente2@serlabs.edu.br`   | `docente123` | Outro Docente, para testar o 403 ao abrir reserva alheia                |
| `tecnico@serlabs.edu.br`    | `tecnico123` | Técnico de Saúde (só vê e decide reservas de Saúde)                     |
| `tecnico.ti@serlabs.edu.br` | `tecnico123` | Técnico de TI                                                           |

Também cria 8 laboratórios (6 de Saúde e 2 de TI) com seus respectivos equipamentos (operacionais e em manutenção). As contas são as mesmas do modo mock, então o login é igual nos dois modos. O arquivo é [`backend/db/seeds/homologacao.sql`](./backend/db/seeds/homologacao.sql). **Não rode em produção** (o comando se recusa com `NODE_ENV=production`).

> **Banco criado antes de 12/11/2026?** Os nomes "Saúde", "Tecnologia da Informação" e "Coordenação Geral" foram gravados com acento quebrado (`SaÃºde`). Corrija com a migration abaixo (funciona no PowerShell, não apaga dados):
>
> ```powershell
> docker cp backend/db/migrations/2026-11-12_corrige_acentos_dados_iniciais.sql serlabs-mysql:/tmp/migration.sql
> docker exec serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER serlabs_db < /tmp/migration.sql'
> ```
>
> O mesmo comando serve para as outras migrations de `backend/db/migrations/`, trocando o nome do arquivo.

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
  - Endpoint de teste: [http://localhost:3000/api/hello](http://localhost:3000/api/hello)

> **👤 Usuário de Teste Padrão (Seed da Coordenação):**  
> O banco de dados já inicializa com uma conta de Coordenação pré-cadastrada no `schema.sql` para testar autenticação e rotas com token JWT:
>
> - **E-mail:** `coordenacao@serlabs.edu.br`
> - **Senha:** `coordenacao123`
> - **Perfil:** `COORDENACAO`  
>   _(💡 Dica: No Swagger, envie um `POST /api/users/login` com esse e-mail e senha para gerar o token e testar as rotas protegidas!)._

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

> **🧪 Modo mock (padrão):** por enquanto o frontend usa **dados mockados** e **não precisa do backend** para logar. Contas de teste:
>
> - Coordenação: `coordenacao@serlabs.edu.br` / `coordenacao123`
> - Docente: `docente@serlabs.edu.br` / `docente123`
> - Técnico: `tecnico@serlabs.edu.br` / `tecnico123`
>
> **🔌 Modo real (sem mocks):** com o backend rodando (`npm run dev` em `backend/`, porta 3000, MySQL no ar), use no frontend:
>
> ```powershell
> cd frontend
> npm run dev:real   # equivale a VITE_USE_MOCKS=false (definido no vite.config.js, sem arquivo .env)
> ```
>
> O Vite encaminha `/api` para `http://localhost:3000` (veja `frontend/vite.config.js`). Alternativa: `frontend/.env.local` com `VITE_USE_MOCKS=false` e `npm run dev`. Para voltar aos mocks, use `npm run dev` sem `.env.local`. Mais detalhes na seção 7 do [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md).

#### ✅ Checklist de homologação E2E (modo real)

0. **Banco já existente?** Aplique as migrations pendentes em `backend/db/migrations/`, em ordem de nome (o `schema.sql` só roda na criação do volume).
1. Suba o MySQL (`docker compose up -d`), carregue os dados de teste (`npm run db:seed` em `backend/`, veja "Dados de teste para o modo real" no Passo 1) e suba o backend (`npm run dev` em `backend/`).
   > As contas `docente@`, `docente2@`, `tecnico@` e `tecnico.ti@`, os laboratórios e as turmas **só existem no banco depois do seed** (branch `feat/seed-homologacao`, ainda em PR). Sem ele, só a Coordenação entra, e o Wizard do Docente não mostra turmas.
2. Suba o frontend com `npm run dev:real` e abra [http://localhost:5173/login](http://localhost:5173/login).

##### A. Gestão de Usuários (Coordenação)

3. Entre com a Coordenação seed: `coordenacao@serlabs.edu.br` / `coordenacao123`.
4. Abra a aba **Usuários**: a lista vem do banco, com a **Área** e a tag **Matrícula** preenchidas.
5. Crie um **Técnico** escolhendo área e turno; copie a **senha temporária** exibida.
6. Edite o nome e o e-mail do usuário recém-criado.
7. Desative o usuário pela tabela. Em outra janela anônima, entre com ele antes de desativar e, depois, repita qualquer ação: a próxima requisição deve responder 401 e o app volta para `/login?expirado=true` com o aviso de sessão expirada.
8. Entre com o técnico criado usando a senha temporária: o app abre `/trocar-senha` e bloqueia o resto até a senha ser trocada. O bloqueio também vale no backend: com o token dessa conta, qualquer outra rota da API (ex.: `GET /api/users`) responde 403 com `code: PASSWORD_CHANGE_REQUIRED`; só `PUT /api/users/me/password` funciona. Depois da troca, o painel abre normalmente e o login com a senha nova funciona.
9. Confirme que `/registrar` cai na página 404 e que a tela de login não tem mais o link "Primeira vez?" (não existe cadastro público).

##### B. Agendamento pelo Wizard (Docente) — envio completo (W10)

10. Entre como **Docente** (`docente@serlabs.edu.br` / `docente123`).
11. Em **Meus Laboratórios**, clique em `+ Agendar Lab`:
    - Envie um pedido em TI (turma `CC040NNA`);
    - Envie um pedido em Saúde com upload de arquivo PAP (PDF, PNG ou JPG até 5 MB) e código opcional;
    - Teste uma turma com fracionamento em múltiplos grupos, como `BIO020MNA` (70 alunos, 2 grupos), alterando o horário do grupo 2 para um horário diferente do sugerido automaticamente.
12. Confira no banco (`SELECT codigo, status FROM reservas` e `SELECT * FROM reserva_blocos`) que os pedidos foram gravados com `PENDENTE`, código `TI-AAAA-NNNNN` / `SAU-AAAA-NNNNN`, arquivo gravado na tabela `paps` e os horários individualizados por grupo.

##### C. Fila de Aprovações, Painel do Docente e Relatórios (Integrados)

13. **Técnico de Saúde** (`tecnico@serlabs.edu.br` / `tecnico123`):
    - A aba **Aprovações** lista apenas pedidos de Saúde e permite filtrar por status (Pendentes por padrão, Aprovadas, Rejeitadas, Canceladas, Todas);
    - Abra o modal de detalhes/decisão de um pedido de Saúde e baixe a PAP anexada;
    - Aprove um pedido (justificativa opcional);
    - Tente rejeitar outro sem justificativa (o sistema bloqueia); preencha a justificativa e confirme a rejeição;
    - Caso haja dois pedidos concorrendo pelo mesmo horário em laboratório de Saúde, aprovar o segundo retornará conflito 409 no modal, mantendo o pedido pendente.
14. **Técnico de TI** (`tecnico.ti@serlabs.edu.br` / `tecnico123`):
    - A aba **Aprovações** lista apenas pedidos da área de TI.
15. **Docente** (`docente@serlabs.edu.br`):
    - O carrossel e a aba Histórico mostram os status atualizados de cada bloco;
    - No modal **Detalhes da Reserva**, clique em **Cancelar Reserva** e confirme no `ConfirmDialog` (se a reserva aprovada estiver a menos de 24 horas do início, o backend retornará 409 com a mensagem informativa exibida ao usuário);
    - No modo real (`dev:real`), os botões Começar/Finalizar aula e feedback não são exibidos (o backend não possui essas rotas ainda).
16. **Outro Docente** (`docente2@serlabs.edu.br` / `docente123`):
    - Tentar consultar ou interagir com reservas pertencentes a outro docente retorna HTTP 403 Forbidden.
17. **Coordenação**, aba **Laboratórios** e aba **Relatórios**:
    - Em **Laboratórios**: criar, editar, desativar e reativar laboratórios, visualizando a lista de equipamentos cadastrados (operacionais e em manutenção);
    - Em **Relatórios**: visualize a taxa de ocupação do mês, horas reservadas, docentes mais frequentes, horários de pico, métricas gerenciais e realize o download da planilha pelo botão **Exportar CSV**.
18. **Minha conta** (todos os perfis):
    - Visualizar os dados cadastrais e realizar a alteração de senha de acesso.

> **Nota:** Os recursos de Começar/Finalizar aula e Envio de Feedback ainda não possuem suporte a rotas no backend. No modo real (`VITE_USE_MOCKS=false`), esses controles permanecem ocultos para evitar estados falsos de sucesso; no modo mock (`npm run dev`), continuam disponíveis para validação de layout.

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

### 6. Outros problemas com o banco

`Access denied`, `ECONNREFUSED`, `Public Key Retrieval is not allowed`, container em `Restarting` e outros: veja o [roteiro de diagnóstico](./BANCO_DE_DADOS.md#-9-roteiro-de-diagnóstico-passo-a-passo) e a [lista de problemas comuns](./BANCO_DE_DADOS.md#-10-problemas-comuns-e-soluções) do Guia do Banco.
