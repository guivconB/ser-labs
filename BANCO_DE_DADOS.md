# 🐳 Guia do Banco de Dados e do Docker: SERLabs

Este guia explica **como o banco de dados do SERLabs funciona dentro do Docker**, como configurar a porta, como conectar com Workbench/DBeaver e como diagnosticar os problemas mais comuns.

Ele foi escrito para quem está aprendendo: cada comando vem com a explicação do que ele faz e de como ler a saída.

> - Só quer subir o projeto? Siga o [Guia de Execução Local](./COMO_RODAR.md) e volte aqui se algo der errado.
> - Testes de integração e banco de testes: veja também o [Guia de Testes](./TESTES.md).

## 📑 Sumário

1. [Resumo rápido (cola)](#-1-resumo-rápido-cola)
2. [Conceitos que você precisa saber](#-2-conceitos-que-você-precisa-saber)
3. [Os dois bancos do projeto](#-3-os-dois-bancos-do-projeto)
4. [Os arquivos `.env`](#-4-os-arquivos-env)
5. [Escolhendo a porta do banco](#-5-escolhendo-a-porta-do-banco)
6. [Comandos do dia a dia](#-6-comandos-do-dia-a-dia)
7. [Conectando com Workbench, DBeaver e terminal](#-7-conectando-com-workbench-dbeaver-e-terminal)
8. [O `schema.sql` e o volume de dados](#-8-o-schemasql-e-o-volume-de-dados)
9. [Roteiro de diagnóstico passo a passo](#-9-roteiro-de-diagnóstico-passo-a-passo)
10. [Problemas comuns e soluções](#-10-problemas-comuns-e-soluções)
11. [Regras de segurança](#-11-regras-de-segurança)
12. [Glossário](#-12-glossário)

---

## ⚡ 1. Resumo rápido (cola)

| O quê | Valor |
| :--- | :--- |
| Container do banco de desenvolvimento | `serlabs-mysql` (serviço `db`) |
| Container do banco de testes | `serlabs-mysql-test` (serviço `db-test`, só sobe com `--profile test`) |
| Imagem | `mysql:8.0` |
| Banco de desenvolvimento | `serlabs_db` |
| Usuário | `serlabs_user` (definido por `DB_USER`) |
| Senha | a que estiver em `DB_PASSWORD` no `.env` |
| Host | `127.0.0.1` |
| Porta | a que estiver em `DB_PORT` no `.env` (padrão `3306`; **use `3308` se você tem MySQL instalado no Windows**) |
| Volume com os dados | `ser-labs_mysql_data` |

```powershell
docker compose up -d          # sobe (ou recria) o banco
docker ps                     # mostra os containers rodando e as portas
docker compose logs db --tail 50   # últimas 50 linhas de log do banco
docker compose stop           # para o banco sem apagar nada
```

**Mudou alguma coisa no `.env`?** Rode `docker compose up -d` de novo. O Compose percebe a mudança e recria o container. Os dados ficam no volume e não são perdidos.

---

## 🧠 2. Conceitos que você precisa saber

### Imagem, container e volume

| Conceito | Analogia | No SERLabs |
| :--- | :--- | :--- |
| **Imagem** | O "instalador" de um programa. É só leitura. | `mysql:8.0`, baixada do Docker Hub. |
| **Container** | O programa instalado e rodando, numa "mini máquina" isolada do seu PC. | `serlabs-mysql` e `serlabs-mysql-test`. |
| **Volume** | Um HD externo plugado no container. Os dados ficam nele mesmo que o container seja apagado. | `mysql_data` (o nome real fica `ser-labs_mysql_data`, com o nome da pasta do projeto como prefixo). |
| **tmpfs** | Um "disco" que existe só na memória RAM. Some quando o container para. | Usado pelo banco de testes, para começar sempre limpo. |

Consequência importante: **apagar o container não apaga os dados**. O que apaga os dados é apagar o **volume** (`docker compose down -v`).

### Portas: o "número de telefone" dos programas

Todo programa que recebe conexões de rede "atende" numa **porta**, que é um número de 0 a 65535. O MySQL atende, por padrão, na **3306**.

Só **um programa por vez** pode atender numa mesma porta do PC. Se dois tentassem atender o mesmo número, o sistema não saberia para quem entregar a ligação. Por isso o segundo programa recebe um erro do tipo `port is already allocated` (porta já ocupada).

### Mapeamento de portas do Docker: `porta_do_PC:porta_do_container`

O container tem a sua própria rede isolada. Dentro dele, o MySQL **sempre** atende na 3306. Para alcançar esse MySQL a partir do seu PC, o Docker abre uma "porta de entrada" no PC e encaminha tudo para dentro do container.

No `docker-compose.yml`:

```yaml
ports:
  - "${DB_PORT:-3306}:3306"
#     ▲ porta do PC     ▲ porta dentro do container
```

Com `DB_PORT=3308`, o desenho fica assim:

```text
 Seu PC (Windows)                                  Docker
┌──────────────────────────────────────┐        ┌──────────────────────────────┐
│                                      │        │  serlabs-mysql               │
│  Workbench / DBeaver / backend ──────┼─3308──▶│  MySQL ouvindo na 3306       │
│                                      │        │  banco: serlabs_db           │
│                                      │        └──────────────────────────────┘
│                                      │        ┌──────────────────────────────┐
│  testes de integração ───────────────┼─3307──▶│  serlabs-mysql-test (3306)   │
│                                      │        │  banco: serlabs_test         │
│                                      │        └──────────────────────────────┘
│  MySQL80 (serviço do Windows)        │
│  ouvindo na 3306 ◀── quem conectar   │
│  em 127.0.0.1:3306 cai AQUI          │
└──────────────────────────────────────┘
```

Repare que **cada container usa a 3306 por dentro** e isso não é problema, porque cada um tem a sua rede. O que não pode repetir é o lado esquerdo, a porta do PC.

Quando o `docker ps` mostra `0.0.0.0:3308->3306/tcp`, leia assim:

- `0.0.0.0` = "em todos os endereços de rede do PC" (o `[::]` que aparece junto é o mesmo, só que em IPv6);
- `3308` = a porta do PC;
- `->3306` = é encaminhada para a 3306 do container;
- `/tcp` = o protocolo de rede usado.

### A sintaxe `${VAR:-padrão}` do Compose

O `docker-compose.yml` não tem valores fixos de porta e senha. Ele usa variáveis:

| Escrita | Significado |
| :--- | :--- |
| `${DB_PORT}` | Usa o valor de `DB_PORT`. Se não existir, fica vazio (e geralmente quebra). |
| `${DB_PORT:-3306}` | Usa o valor de `DB_PORT`. **Se não existir ou estiver vazio, usa `3306`.** |

De onde vem o valor, em ordem de prioridade:

1. Variáveis de ambiente do terminal em que você rodou o comando (ex.: `$env:DB_PORT = "3310"` no PowerShell);
2. O arquivo **`.env` na mesma pasta do `docker-compose.yml`** (a raiz do projeto);
3. O padrão depois do `:-`.

Para ver como o Compose "enxergou" o arquivo depois de trocar as variáveis:

```powershell
docker compose config
```

> ⚠️ Esse comando imprime as senhas na tela. Não cole a saída em lugar público.

### `profiles`: serviços que só sobem quando pedidos

O `db-test` tem `profiles: ['test']`. Isso quer dizer que `docker compose up -d` **ignora** esse serviço. Ele só sobe com `--profile test`, que é o que o script `npm run db:test:up` faz.

### `restart: always`

O serviço `db` tem `restart: always`: sempre que o Docker Desktop iniciar, o banco sobe junto. Se você não quer o banco ligado, pare com `docker compose stop`. Ele continua parado até você subir de novo.

---

## 💾 3. Os dois bancos do projeto

| | Desenvolvimento | Testes de integração |
| :--- | :--- | :--- |
| Serviço / container | `db` / `serlabs-mysql` | `db-test` / `serlabs-mysql-test` |
| Como sobe | `docker compose up -d` | `npm run db:test:up` (no `backend/`) ou `npm run test:integration` (na raiz) |
| Porta no PC | `DB_PORT` (padrão `3306`) | `TEST_DB_PORT` (padrão `3307`) |
| Banco | `serlabs_db` | `serlabs_test` |
| Usuário / senha | `DB_USER` / `DB_PASSWORD` do `.env` | `serlabs_test` / `serlabs_test` (fixos) |
| Onde ficam os dados | volume `mysql_data` (persistente) | `tmpfs` (memória; some ao parar) |
| `schema.sql` roda quando? | Só na **primeira** criação do volume | Toda vez que o container sobe |

> As duas portas **precisam ser diferentes**. Por isso nunca use `DB_PORT=3307`: o banco de desenvolvimento colidiria com o de testes.

Os testes têm uma trava: eles se recusam a rodar num banco cujo nome não termine com `_test` (veja `backend/tests/setup/testDb.js`). Assim ninguém apaga dados do `serlabs_db` por engano.

---

## 🔑 4. Os arquivos `.env`

O projeto tem **dois** arquivos `.env`, lidos por programas diferentes:

| Arquivo | Quem lê | Para quê |
| :--- | :--- | :--- |
| `.env` (raiz) | Docker Compose | Criar o container: porta, usuário e senhas do MySQL. |
| `backend/.env` | Backend Node.js (`dotenv`, em `backend/src/config/db.js`) | Conectar no banco e assinar os tokens JWT. |

Os dois são criados a partir dos modelos versionados (`.env.example` e `backend/.env.example`):

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

Arquivos `.env` reais **nunca vão para o Git** (estão no `.gitignore`), porque têm senhas.

### Variáveis do `.env` da raiz

| Variável | Padrão no compose | Para que serve |
| :--- | :--- | :--- |
| `DB_PORT` | `3306` | Porta do **PC** que leva ao banco de desenvolvimento. |
| `DB_USER` | `serlabs_user` | Usuário criado no MySQL na primeira inicialização. |
| `DB_PASSWORD` | `serlabs_password` | Senha desse usuário. |
| `DB_ROOT_PASSWORD` | `rootpassword` | Senha do `root` (administrador) do MySQL. |
| `TEST_DB_PORT` | `3307` | (Opcional) porta do PC para o banco de testes. |

### Variáveis do `backend/.env` ligadas ao banco

| Variável | Padrão no código | Precisa bater com |
| :--- | :--- | :--- |
| `DB_HOST` | `localhost` | — |
| `DB_PORT` | `3306` | **`DB_PORT` do `.env` da raiz** |
| `DB_USER` | (obrigatório) | `DB_USER` do `.env` da raiz |
| `DB_PASSWORD` | (obrigatório) | `DB_PASSWORD` do `.env` da raiz |
| `DB_NAME` | `serlabs_db` | `serlabs_db` |

> 💡 **Regra de ouro:** mudou `DB_PORT`, `DB_USER` ou `DB_PASSWORD` num `.env`, mude no outro também. Depois, rode `docker compose up -d` e **reinicie o backend** (ele só lê o `.env` quando inicia).

### ⚠️ Usuário e senha só valem na primeira inicialização

As variáveis `MYSQL_USER`, `MYSQL_PASSWORD` e `MYSQL_ROOT_PASSWORD` (que o compose preenche com `DB_USER`, `DB_PASSWORD` e `DB_ROOT_PASSWORD`) só são usadas pelo MySQL **quando o volume é criado pela primeira vez**.

Se você trocar a senha no `.env` depois disso, o MySQL **continua com a senha antiga**, e a conexão falha com `Access denied`. Veja como resolver na [seção 10](#-10-problemas-comuns-e-soluções).

A porta (`DB_PORT`) é diferente: ela é do Docker, não do MySQL, e pode ser trocada quando quiser.

---

## 🔌 5. Escolhendo a porta do banco

| Porta | Situação |
| :--- | :--- |
| `3306` | Padrão do MySQL. **Ocupada** se você tem o MySQL instalado no Windows (serviço `MySQL80`). |
| `33060` | Também é do MySQL do Windows (o "X Protocol"). Aparece junto no `netstat`. Pode ignorar. |
| `3307` | **Reservada** para o banco de testes (`db-test`). Não use para o desenvolvimento. |
| `3308` | ✅ **Recomendada** para quem tem MySQL no Windows. |

### Como saber se uma porta está livre

```powershell
netstat -ano | findstr :3308
```

- **Sem saída:** a porta está livre.
- **Com uma linha `LISTENING`:** alguém já está usando. O último número da linha é o PID do programa (veja abaixo).

> `findstr :3306` também mostra linhas da `33060`, porque ele procura o texto `:3306` em qualquer parte da linha. Olhe a coluna do endereço local para saber qual é qual.

### Como descobrir qual programa está na porta

O **PID** (*Process ID*) é o número que o Windows dá a cada programa em execução. Com ele você descobre o nome do programa:

```powershell
tasklist /FI "PID eq 8524"
```

Exemplo de saída real:

```text
Nome da imagem            Identifi Nome da sessão       Sessão# Uso de memór
========================= ======== ================ =========== ============
mysqld.exe                    8524 Services                   0     60.796 K
```

| Nome que aparece | O que é |
| :--- | :--- |
| `mysqld.exe` | MySQL instalado no Windows |
| `com.docker.backend.exe` ou `wslrelay.exe` | Uma porta publicada pelo Docker |
| `MySQLWorkbench.exe` | O Workbench conectado (lado "cliente" da conexão, linha `ESTABLISHED`) |

Alternativa só em PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 3306 -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
Get-Process -Id 8524
```

### Como trocar a porta (sem mexer no `docker-compose.yml`)

1. No `.env` da raiz: `DB_PORT=3308`
2. No `backend/.env`: `DB_PORT=3308`
3. Recrie o container:
   ```powershell
   docker compose up -d
   ```
4. Confira:
   ```powershell
   docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
   ```
   Deve aparecer `0.0.0.0:3308->3306/tcp`.
5. Reinicie o backend, se ele estiver rodando.

### E o MySQL do Windows?

Você **não precisa** parar o MySQL instalado no Windows: os dois convivem, cada um na sua porta. Se mesmo assim quiser pará-lo:

```powershell
sc.exe query MySQL80     # mostra o estado (RUNNING = ligado, STOPPED = parado)
```

Para parar ou desativar, use o `services.msc` (Serviços do Windows) como administrador. Lembre que outros projetos seus (como os bancos `sakila` e `world`) dependem dele.

> No PowerShell, escreva `sc.exe` e não só `sc`. No PowerShell, `sc` é um apelido do comando `Set-Content`.

---

## 🧰 6. Comandos do dia a dia

Todos rodam na **raiz do projeto** (pasta onde está o `docker-compose.yml`).

| Comando | O que faz | Apaga dados? |
| :--- | :--- | :--- |
| `docker compose up -d` | Sobe o banco em segundo plano (`-d` = *detached*). Se algo mudou no `.env` ou no compose, recria o container. | Não |
| `docker compose ps` | Lista os containers deste projeto. | Não |
| `docker ps` | Lista todos os containers rodando no PC. | Não |
| `docker ps -a` | Inclui os parados (`-a` = *all*). | Não |
| `docker compose logs db --tail 50` | Últimas 50 linhas de log do banco. | Não |
| `docker compose logs db -f` | Acompanha o log ao vivo (`Ctrl + C` para sair). | Não |
| `docker compose stop` | Para o container (ele continua existindo). | Não |
| `docker compose start` | Liga de novo um container parado. | Não |
| `docker compose restart db` | Reinicia o banco. **Não** relê o `.env`; para isso, use `up -d`. | Não |
| `docker compose down` | Para e **remove** o container e a rede. O volume fica. | Não |
| `docker compose down -v` | Remove container, rede **e volume**. | ⚠️ **SIM, tudo** |
| `docker volume ls` | Lista os volumes. O do projeto é `ser-labs_mysql_data`. | Não |

### Rodando SQL de dentro do container (sem digitar senha)

O container já conhece o usuário e a senha (em variáveis de ambiente). Dá para aproveitar isso e não expor a senha no terminal:

```powershell
"SHOW TABLES;" | docker exec -i serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -t -u$MYSQL_USER serlabs_db'
```

Como ler esse comando:

- `"SHOW TABLES;" |` manda o SQL pela entrada do próximo comando;
- `docker exec -i serlabs-mysql` executa algo **dentro** do container (`-i` deixa a entrada aberta para receber o SQL);
- `sh -c '...'` roda o trecho entre aspas simples no shell do Linux do container;
- `$MYSQL_PASSWORD` e `$MYSQL_USER` são lidos **dentro** do container;
- `MYSQL_PWD=...` passa a senha para o `mysql` sem ela aparecer na linha de comando;
- `-t` formata a saída como tabela.

Para abrir um terminal SQL interativo:

```powershell
docker exec -it serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER serlabs_db'
```

Digite `exit` para sair.

> ⚠️ **Cuidado com aspas no PowerShell do Windows (5.1).** Ele remove aspas duplas que estão **dentro** de um argumento passado para programas externos. Por isso, um comando como `docker exec ... sh -c 'mysql -e "SHOW TABLES"'` falha com `ERROR 1064 ... near ''`. Use a forma acima (SQL entrando pelo `|`) ou abra o terminal interativo.

> As variáveis `$MYSQL_USER` e `$MYSQL_PASSWORD` do container guardam os valores do `.env` **do momento em que o container foi criado**. Se o volume é mais antigo que a senha atual, veja o `Access denied` na [seção 10](#-10-problemas-comuns-e-soluções).

---

## 💻 7. Conectando com Workbench, DBeaver e terminal

Dados da conexão (troque a porta se a sua for outra):

| Campo | Valor |
| :--- | :--- |
| Host | `127.0.0.1` |
| Porta | `3308` (o valor de `DB_PORT`) |
| Banco (schema) | `serlabs_db` |
| Usuário | `serlabs_user` |
| Senha | o valor de `DB_PASSWORD` no `.env` |

> Prefira `127.0.0.1` a `localhost`: alguns clientes tratam `localhost` de forma especial, e o endereço numérico evita surpresas.

### MySQL Workbench

1. Na tela inicial, clique no **+** ao lado de *MySQL Connections*.
2. *Connection Name*: `SERLabs (Docker)`.
3. *Hostname*: `127.0.0.1` · *Port*: `3308` · *Username*: `serlabs_user`.
4. *Password*: clique em **Store in Vault...** e digite a senha.
5. *Default Schema*: `serlabs_db`.
6. **Test Connection** → **OK**.

Como saber se você caiu no banco certo: o painel *Schemas* deve mostrar `serlabs_db`. Se aparecerem `sakila`, `world`, `sys` ou bancos de outros projetos, você está no MySQL do Windows (porta errada).

### DBeaver

1. **Nova conexão** → **MySQL**.
2. *Server Host*: `127.0.0.1` · *Port*: `3308` · *Database*: `serlabs_db`.
3. *Username*: `serlabs_user` · *Password*: a do `.env`.
4. Aba **Driver properties**, ajuste:
   - `allowPublicKeyRetrieval` = `true`
   - `useSSL` = `false`
5. **Test Connection** → **Finish**.

**Por que essas duas propriedades?** O MySQL 8 usa, por padrão, o método de login `caching_sha2_password`. Sem SSL, o cliente precisa pedir ao servidor uma chave pública para enviar a senha de forma protegida. O driver JDBC do DBeaver bloqueia esse pedido por padrão e mostra o erro `Public Key Retrieval is not allowed`. Em desenvolvimento local, liberar isso é seguro. **Não use essa configuração em servidores de produção.**

### Backend (Node.js)

O backend usa o `backend/.env`. Com `DB_PORT=3308` lá, nada mais precisa mudar. Rode `npm run dev` dentro de `backend/`.

---

## 🌱 8. O `schema.sql` e o volume de dados

O arquivo `backend/db/schema.sql` cria as tabelas do sistema (usuários, laboratórios, reservas, tokens de redefinição de senha, fila de notificações etc.; a lista completa está no próprio arquivo) e insere os dados iniciais (instituição `SER`, unidade `AJU`, áreas e o usuário da Coordenação).

Ele é montado no container em `/docker-entrypoint-initdb.d/01-schema.sql`, e logo depois vem o `backend/db/seeds/admin-padrao.sql`, montado como `02-admin-padrao.sql`, que cria a conta `ADMIN` padrão do ambiente local. A imagem oficial do MySQL executa os arquivos dessa pasta, em ordem de nome, **uma única vez: quando o volume de dados está vazio**, ou seja, na primeira inicialização.

As outras contas de teste (Docentes e Técnicos), as turmas e os laboratórios **não** entram por aqui: vêm do `npm run db:seed` no `backend/`, que pode rodar a qualquer momento sem duplicar nada (lista de contas no [`COMO_RODAR.md`](./COMO_RODAR.md)).

Consequências:

- Se você alterar o `schema.sql` depois, **o banco não muda sozinho**.
- Se o volume já existia antes do `schema.sql` (ou de uma tabela nova), as tabelas não aparecem.
- Recriar o container (`up -d`, `down` sem `-v`) **não** roda o script de novo, porque o volume continua cheio.

### Como conferir se as tabelas existem

```powershell
"SHOW TABLES;" | docker exec -i serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -t -u$MYSQL_USER serlabs_db'
```

O esperado é a lista das tabelas definidas no `schema.sql`.

### Se falta só uma tabela nova (ex.: `tokens_redefinicao_senha`)

Quando o `schema.sql` muda e o seu banco local já existia, a mudança não aparece sozinha. Sem apagar nada, rode os arquivos de `backend/db/migrations/` que você ainda não aplicou, pelo Workbench/DBeaver (seção 7). Existem várias migrations (a lista completa e o que cada uma faz está no [`README` das migrations](./backend/db/migrations/README.md)). Alguns exemplos do que acontece **sem** elas: sem `2026-11-11_tokens_redefinicao_senha.sql` as rotas de "esqueci a senha" respondem 500; sem `2026-11-11_notification_outbox.sql`, criar, aprovar, rejeitar e cancelar reserva respondem 500; sem `2026-11-23_multi_unidade_instituicao.sql`, o login e as consultas por unidade falham; sem `2026-11-24_solicitacoes_troca.sql`, as rotas `/api/trocas` falham; sem `2026-11-25_notificacoes.sql`, o sino do header não carrega; sem `2026-11-26_perfil_admin.sql`, o `npm run admin:criar` falha; sem `2026-11-29_audit_logs.sql`, as rotas continuam funcionando, mas a trilha de auditoria deixa de ser gravada sem nenhum aviso (o erro é ignorado de propósito); `2026-12-03_audit_logs_indexes.sql` adiciona índices complementares para os filtros de `GET /api/auditoria`; `2026-12-03_remove_bancadas_qr_token.sql` remove a coluna obsoleta `bancadas.qr_token` (QR Code fora do escopo); sem `2026-12-03_audit_logs_historico_atividades.sql`, a tela **Histórico de atividades** falha ao ler as colunas `perfil` e `resultado`, e as ações novas deixam de entrar na trilha sem aviso.

### Se o `serlabs_db` existe mas está vazio (sem tabelas)

Você **não precisa apagar o volume**. Dá para rodar o script na mão, usando o arquivo que já está montado no container:

```powershell
docker exec serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER serlabs_db < /docker-entrypoint-initdb.d/01-schema.sql'
```

> Isso só funciona com o banco **vazio**. Se algumas tabelas já existirem, o script para com `Table ... already exists`.

### Resetar o banco do zero (⚠️ apaga tudo)

Use só se você **não se importa** em perder os dados do seu banco local:

```powershell
docker compose down -v    # remove container + volume (APAGA OS DADOS)
docker compose up -d      # cria volume novo e roda o schema.sql e o admin-padrao.sql
cd backend; npm run db:seed   # recria as contas e os dados de teste
```

O MySQL leva alguns segundos para rodar o script na primeira subida. Acompanhe com `docker compose logs db -f` até ver `ready for connections`.

### Migrations: atualizar um banco que já existe (sem perder os dados)

O `schema.sql` só roda quando o volume é criado. Quando um PR muda o schema, ele também traz um arquivo em `backend/db/migrations/`, com a data no nome, para quem **já tem o banco de pé**. Você tem duas saídas:

- **Resetar** (seção acima): mais simples, mas apaga os dados locais.
- **Aplicar as migrations**, na ordem dos nomes dos arquivos, que mantém os dados.

Antes de aplicar, faça um backup (por exemplo, com o _Data Export_ do Workbench). Depois, para cada arquivo ainda não aplicado:

```powershell
Get-Content backend/db/migrations/2026-11-11_reservas_integracao.sql | docker exec -i serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER serlabs_db'
```

Regras:

- Migration é para banco criado **antes** da mudança. Num volume novo o `schema.sql` já traz tudo, e rodar a migration de novo dá erro de coluna duplicada.
- Cada arquivo roda **uma vez**. Se der erro no meio, volte o backup em vez de repetir.
- Quem altera o `schema.sql` cria a migration correspondente no mesmo PR e avisa o time (veja as regras de PR no [`ONBOARDING.md`](./ONBOARDING.md)).

---

## 🔍 9. Roteiro de diagnóstico passo a passo

Use este roteiro quando "o banco não aparece", "não conecta" ou "as tabelas sumiram". Rode na ordem e compare com o esperado.

### Passo 1: o Docker está rodando?

```powershell
docker info
```

- **Funciona:** mostra várias informações (versão, número de containers etc.).
- **Erro** `error during connect` ou `O termo 'docker' não é reconhecido`: o Docker Desktop está fechado ou não está instalado. Abra o Docker Desktop e espere ele ficar *Running*.

Versão resumida:

```powershell
docker info --format "Versão={{.ServerVersion}} Rodando={{.ContainersRunning}} Parados={{.ContainersStopped}}"
```

### Passo 2: o container está de pé? Em qual porta?

```powershell
docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

| `STATUS` | Significado | O que fazer |
| :--- | :--- | :--- |
| `Up 7 minutes` | Rodando há 7 minutos. | Confira a coluna `PORTS`. |
| `Exited (1) ...` | Parou com erro. | Veja os logs (passo 6). |
| `Restarting` | Sobe, quebra e tenta de novo, sem parar. | Veja os logs (passo 6). |
| (não aparece) | O container nunca foi criado. | `docker compose up -d`. |

Na coluna `PORTS`, `0.0.0.0:3308->3306/tcp` quer dizer que o banco está na **3308** do seu PC. **É essa porta que você usa para conectar.**

### Passo 3: o que o `.env` está definindo?

Mostra as variáveis do `.env` da raiz escondendo as senhas:

```powershell
Get-Content .env | ForEach-Object { if ($_ -match '^\s*([^#=]+)=') { $n = $matches[1].Trim(); if ($n -match 'PASS|SECRET|KEY|TOKEN') { "$n=****" } else { $_ } } else { $_ } }
```

Confira se o `DB_PORT` daqui bate com a porta do passo 2 e com o `DB_PORT` do `backend/.env`.

### Passo 4: quem está na porta 3306 (ou na que você quer usar)?

```powershell
netstat -ano | findstr :3306
```

Exemplo de saída e como ler:

```text
  TCP    0.0.0.0:3306       0.0.0.0:0       LISTENING       8524
  TCP    [::1]:50469        [::1]:3306      ESTABLISHED     34768
```

| Coluna | Significado |
| :--- | :--- |
| `TCP` | Protocolo. |
| `0.0.0.0:3306` | Endereço **local**: este PC, porta 3306. |
| `0.0.0.0:0` | Endereço remoto (em `LISTENING` não tem ninguém do outro lado ainda). |
| `LISTENING` | Programa "atendendo" nessa porta, esperando conexões. |
| `ESTABLISHED` | Uma conexão aberta entre dois programas. |
| `8524` | **PID** do programa dono da linha. |

Depois, descubra o nome do programa:

```powershell
tasklist /FI "PID eq 8524"
```

Se der `mysqld.exe`, é o MySQL do Windows. Se der `MySQLWorkbench.exe` numa linha `ESTABLISHED` apontando para `:3306`, é o seu Workbench conectado **nele**.

### Passo 5: o MySQL do Windows está ligado?

```powershell
sc.exe query MySQL80
```

`ESTADO: 4 RUNNING` = ligado. `ESTADO: 1 STOPPED` = desligado. Se ele estiver ligado e o `DB_PORT` for `3306`, há conflito: troque a porta (seção 5).

### Passo 6: o que o container diz nos logs?

```powershell
docker compose logs db --tail 50
```

Mensagens que importam:

| Mensagem no log | Significado |
| :--- | :--- |
| `ready for connections` | O MySQL está pronto. 🎉 |
| `Entrypoint script ... running /docker-entrypoint-initdb.d/01-schema.sql` | O `schema.sql` está rodando (só na primeira vez). |
| `Entrypoint script ... running /docker-entrypoint-initdb.d/02-admin-padrao.sql` | A conta `ADMIN` padrão está sendo criada (só na primeira vez). |
| `ERROR ... at line N` | Erro no `schema.sql`. A primeira inicialização fica incompleta. |
| `Bind for 0.0.0.0:3306 failed: port is already allocated` | A porta do PC está ocupada (aparece no `docker compose up`). |
| `mysqld: Can't create/write to file` / `No space left on device` | Problema no disco ou no volume. |

### Passo 7: o banco tem o que deveria ter?

```powershell
"SHOW DATABASES; USE serlabs_db; SHOW TABLES;" | docker exec -i serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_PASSWORD mysql -t -u$MYSQL_USER'
```

Deve listar `serlabs_db` e as 10 tabelas. Se o `serlabs_db` existir e estiver vazio, veja a [seção 8](#-8-o-schemasql-e-o-volume-de-dados).

### Exemplo real: "o `serlabs_db` não aparece no Workbench"

Sintoma: no Workbench, em `127.0.0.1:3306`, apareciam `bipescola`, `sakila`, `sys` e `world`, e o `serlabs_db` não estava lá.

O que o roteiro mostrou:

1. `docker ps -a` → `serlabs-mysql` estava **rodando**, mas com `0.0.0.0:3307->3306/tcp`;
2. `.env` → `DB_PORT=3307`;
3. `netstat` + `tasklist` → a 3306 era do `mysqld.exe` (MySQL do Windows) e o `MySQLWorkbench.exe` estava conectado nela;
4. `sc.exe query MySQL80` → `RUNNING`.

Causa: o Workbench estava conectado no **MySQL do Windows**, não no Docker. Além disso, a 3307 colidiria com o banco de testes.

Solução: `DB_PORT=3308` nos dois `.env`, `docker compose up -d`, conferir `0.0.0.0:3308->3306/tcp` e criar uma conexão nova no Workbench na porta 3308. Nenhum dado foi perdido.

---

## 🚑 10. Problemas comuns e soluções

### No Workbench/DBeaver aparecem `sakila`, `world`, `sys` ou bancos de outros projetos, e não o `serlabs_db`
- **Causa:** você conectou no MySQL instalado no Windows (porta 3306), não no container.
- **Solução:** conecte na porta do `DB_PORT` (ex.: `3308`). Confira com `docker ps`.

### `Bind for 0.0.0.0:3306 failed: port is already allocated`
- **Causa:** outra coisa (geralmente o MySQL do Windows) já usa a porta do PC.
- **Solução:** troque `DB_PORT` para `3308` nos dois `.env` e rode `docker compose up -d` (seção 5). Não use `3307`.

### `Error: connect ECONNREFUSED 127.0.0.1:3306` (ou outra porta) no backend
- **Causa:** nada está ouvindo na porta que o backend tenta usar. Ou o container está parado, ou o `DB_PORT` do `backend/.env` não bate com o do `.env` da raiz.
- **Solução:** `docker ps` para ver a porta real. Ajuste o `backend/.env` e reinicie o backend.

### `Access denied for user 'serlabs_user'@'...' (using password: YES)`
- **Causa provável:** a senha do `.env` foi trocada **depois** de o volume ser criado. O MySQL guardou a senha antiga (seção 4).
- **Solução sem perder dados:** volte a senha antiga no `.env`. **Ou** troque a senha no MySQL usando o root:
  ```powershell
  docker exec -it serlabs-mysql sh -c 'MYSQL_PWD=$MYSQL_ROOT_PASSWORD mysql -uroot'
  ```
  e, dentro do MySQL:
  ```sql
  ALTER USER 'serlabs_user'@'%' IDENTIFIED BY 'nova_senha_igual_ao_env';
  ```
  Se o root também não entrar, a senha de root é a da **primeira** inicialização.
- **Solução apagando os dados:** `docker compose down -v` e `docker compose up -d` (⚠️ perde tudo).

### `Public Key Retrieval is not allowed` (DBeaver e outros clientes Java)
- **Solução:** em *Driver properties*, `allowPublicKeyRetrieval=true` e `useSSL=false` (seção 7).

### As tabelas não existem / o `serlabs_db` está vazio
- **Causa:** o `schema.sql` só roda na criação do volume (seção 8).
- **Solução:** com o banco vazio, rode o script na mão (seção 8). Reset completo só se puder perder os dados.

### Mudei o `schema.sql` e o banco não mudou
- **Causa:** mesma da anterior. O script não roda de novo sozinho.
- **Solução:** aplique a mudança com um `ALTER TABLE` / `CREATE TABLE` manual, ou resete o banco (perde os dados). O banco de **testes** sempre pega o schema novo, porque recomeça do zero a cada subida.

### Mudei o `.env` e nada aconteceu
- **Causa:** `docker compose restart` não relê o `.env`, e o backend só lê o dele ao iniciar.
- **Solução:** `docker compose up -d` (recria o container com os valores novos) e reinicie o backend.

### O container fica em `Restarting` ou `Exited (1)`
- **Solução:** `docker compose logs db --tail 50` e procure a primeira linha com `ERROR` (seção 9, passo 6).

### `ERROR 1064 ... near ''` ao rodar `docker exec ... -e "SQL"` no PowerShell
- **Causa:** o PowerShell 5.1 removeu as aspas duplas internas do comando.
- **Solução:** mande o SQL pelo `|` (seção 6).

### Aviso `the attribute 'version' is obsolete`
- É só um aviso do Docker Compose v2: a linha `version: '3.8'` do `docker-compose.yml` não é mais usada. Não afeta nada.

---

## 🔒 11. Regras de segurança

Antes de rodar qualquer um destes, pare e confirme que é isso mesmo que você quer:

| Ação | Risco |
| :--- | :--- |
| `docker compose down -v` | Apaga o volume: **todos os dados do banco local somem**. |
| `docker volume rm ...` / `docker volume prune` | Mesmo efeito: apaga dados. |
| `DROP`, `DELETE`, `TRUNCATE` no `serlabs_db` | Apaga tabelas ou registros. Não há "desfazer". |
| Parar/desativar o serviço `MySQL80` do Windows | Outros projetos seus dependem dele. |
| Editar o `docker-compose.yml` | Afeta o time inteiro. Prefira ajustar o **seu** `.env`. |
| Commitar um `.env` | Expõe senhas. O `.gitignore` bloqueia, e o `npm run verify` também procura segredos. |
| Apontar os testes de integração para o `serlabs_db` | Os testes apagam dados. A trava `_test` existe para impedir isso. Não a contorne. |

---

## 📖 12. Glossário

| Termo | Significado |
| :--- | :--- |
| **Container** | Programa rodando isolado, com o seu próprio sistema de arquivos e rede. |
| **Imagem** | Modelo a partir do qual o container é criado (ex.: `mysql:8.0`). |
| **Volume** | Armazenamento que sobrevive à remoção do container. |
| **tmpfs** | Armazenamento em memória; some quando o container para. |
| **Porta** | Número que identifica qual programa recebe uma conexão de rede. |
| **Mapeamento de porta** | `porta_do_PC:porta_do_container`: encaminha conexões do PC para dentro do container. |
| **`0.0.0.0`** | "Todos os endereços de rede desta máquina." |
| **`127.0.0.1` / `localhost`** | "Esta própria máquina." |
| **PID** | *Process ID*, o número de um programa em execução no sistema. |
| **`LISTENING`** | Programa esperando conexões numa porta. |
| **`ESTABLISHED`** | Conexão aberta entre dois programas. |
| **Profile (Compose)** | Grupo de serviços que só sobe quando pedido (`--profile test`). |
| **`${VAR:-padrão}`** | Usa a variável `VAR`; se não existir ou estiver vazia, usa `padrão`. |
| **`docker-entrypoint-initdb.d`** | Pasta cujos scripts a imagem do MySQL roda **só** na primeira inicialização. |
| **`caching_sha2_password`** | Método de login padrão do MySQL 8; é o motivo do `allowPublicKeyRetrieval` no DBeaver. |
| **Schema** | No MySQL, é sinônimo de "banco de dados" (o `serlabs_db` é um schema). |
