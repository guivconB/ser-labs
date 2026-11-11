# ⚙️ Plano de Implementação: Setup do Backend (Node.js + MVC + MySQL)

Este documento é um guia passo a passo para a equipe de Backend. Ele lista todas as configurações, arquiteturas e comandos de terminal necessários para inicializar o backend do **SERLabs** seguindo perfeitamente os requisitos do projeto.

---

## 1. Premissas Arquiteturais do Projeto
- **Linguagem / Runtime:** JavaScript rodando em Node.js.
- **Padrão Arquitetural:** MVC (Model-View-Controller).
- **Banco de Dados:** MySQL (Relacional).
- **Ferramentas Obrigatórias:** Docker (para o banco de dados), Swagger (para documentação de rotas), Jest (testes) e as regras de Linting (ESLint/Prettier).

---

## 2. Passo a Passo: Setup Inicial e Dependências

No terminal, volte para a raiz do repositório do monorepo (`ser-labs`) e execute:

### Passo 2.1: Inicializar a pasta
```bash
mkdir backend
cd backend
npm init -y
```

### Passo 2.2: Instalar Dependências de Produção
Instale os pacotes centrais para criar a API, conectar ao MySQL e garantir a segurança/conexão.
```bash
npm install express cors dotenv mysql2
```
*(Nota: Se o time decidir usar um ORM como o Prisma ou Sequelize no futuro para facilitar as queries, basta instalá-los depois. Para começar, o `mysql2` nativo garante a conexão básica).*

### Passo 2.3: Instalar Dependências de Desenvolvimento
Instale as ferramentas para reiniciar o servidor automaticamente, rodar testes, configurar o Swagger e manter o código limpo.
```bash
npm install -D nodemon jest supertest swagger-ui-express swagger-jsdoc eslint prettier
```

---

## 3. Criando a Arquitetura MVC
Dentro da pasta `backend`, vamos construir a árvore de diretórios padrão. Execute os comandos abaixo para criar os esqueletos:

```bash
mkdir src
cd src
mkdir config controllers models routes services middlewares docs
```

**O que vai em cada pasta:**
- `config/`: Arquivos de conexão com o banco de dados e variáveis de ambiente.
- `models/`: Representações das tabelas do banco e queries SQL.
- `controllers/`: Recebem a requisição (req, res), chamam os models/services e retornam a resposta.
- `routes/`: Declaração dos endpoints (ex: `router.post('/reservas', reservaController.criar)`).
- `services/`: (Recomendado) Onde a regra de negócio pesada (como validação de horários de laboratório) deve ficar isolada.
- `middlewares/`: Validações de token, tratamento de erros globais, etc.
- `docs/`: Arquivos `.yaml` ou `.json` com a modelagem do Swagger.

---

## 4. Subindo o Banco de Dados com Docker
O sistema exige Docker/Docker Compose para ambiente local. Assim ninguém precisa instalar o MySQL fisicamente na máquina.

Na **raiz do repositório (fora do backend)**, crie um arquivo chamado `docker-compose.yml` com a seguinte configuração:

```yaml
version: '3.8'

services:
  db:
    image: mysql:8.0
    container_name: serlabs-mysql
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: rootpassword
      MYSQL_DATABASE: serlabs_db
      MYSQL_USER: serlabs_user
      MYSQL_PASSWORD: serlabs_password
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql

volumes:
  mysql_data:
```
Para subir o banco na sua máquina, basta rodar:
```bash
docker-compose up -d
```

---

## 5. Configuração do Swagger (Documentação Obrigatória)
Nenhuma rota do nosso backend sobe sem estar documentada. O Swagger é obrigatório.

Crie um arquivo `src/docs/swaggerConfig.js`:
```javascript
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SERLabs API',
      version: '1.0.0',
      description: 'API de Agendamento e Gestão de Laboratórios',
    },
    servers: [
      {
        url: 'http://localhost:3000/api',
      },
    ],
  },
  // Aqui o swagger vai ler os comentários nas rotas para gerar a doc
  apis: ['./src/routes/*.js'], 
};

const swaggerSpec = swaggerJsdoc(options);
module.exports = swaggerSpec;
```
No seu `server.js` ou `app.js` principal, importe e ative a rota:
```javascript
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./docs/swaggerConfig');

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
```

---

## 6. Configuração de Linting e Testes

### 6.1 Integração com o Husky
A equipe de Frontend já instalou o Husky na raiz do monorepo.
No arquivo `package.json` **do backend**, adicione a mesma trava de segurança do `lint-staged` para garantir que ninguém suba código Node.js bagunçado:

```json
"lint-staged": {
  "src/**/*.js": [
    "eslint --fix",
    "prettier --write"
  ]
}
```

### 6.2 Testes com Jest
As regras de negócio do SERLabs (como tempo de buffer de 5 minutos, e mínimo de 72 horas) são críticas. Elas precisam de testes unitários.
No `package.json` do backend, configure o comando:
```json
"scripts": {
  "start": "node src/server.js",
  "dev": "nodemon src/server.js",
  "test": "jest --watchAll"
}
```

---

## 📌 Missão da Equipe de Backend
1. Seguir este setup e garantir que o `npm run dev` inicie o servidor na porta 3000 e conecte com sucesso ao MySQL (via Docker).
2. Garantir que a rota `/api-docs` já esteja abrindo a tela inicial visual do Swagger.
3. Submeter um Pull Request (PR) contendo essa inicialização com o arquivo `.env.example` incluído, para validação da Liderança!

> **Próximos passos:** o setup acima já está pronto. O que falta implementar no backend está no [`BACKLOG_BACKEND.md`](./BACKLOG_BACKEND.md).
