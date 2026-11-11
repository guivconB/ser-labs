# 🗂️ Backlog do Backend

O que ainda falta no backend do SERLabs e as decisões de arquitetura já discutidas. Complementa:

- [`PLANO_IMPLEMENTACAO_BACKEND.md`](./PLANO_IMPLEMENTACAO_BACKEND.md): setup inicial (MVC, Docker, Swagger, testes);
- [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md): telas do frontend e o contrato de dados que cada uma espera;
- [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md): como subir e recriar o banco;
- [`PLANO_INTEGRACAO_RESERVAS.md`](./PLANO_INTEGRACAO_RESERVAS.md): divergências D1–D12 entre o backend de reservas, o front e as decisões da PO.

> Levantamento feito sobre a `develop` em **08/11/2026** e atualizado em **10/11/2026** (`adfa201`), já com as decisões da PO daquele dia. O módulo de reservas **não entra aqui**: o PR #14 (`feat/reservation`) já foi mergeado e o #44 (`feat/usuarios-perfis`) será rebaseado sobre ele. Os ajustes do backend de reservas estão no `PLANO_INTEGRACAO_RESERVAS.md`. Quando um item for resolvido, marque o checkbox e cite o PR.

---

## 1. Pendências na `develop`

- [ ] **`GET /api/users/:id` aberto para qualquer usuário logado.** Em [`userRoutes.js`](./backend/src/routes/userRoutes.js), a rota só exige `authMiddleware`, então um docente lê os dados de qualquer usuário trocando o id. Deve liberar só o próprio usuário e a Coordenação. _(O PR #44 já corrige; se ele for dividido, a correção vai no PR de usuários.)_
- [x] **Remover o auto-cadastro público do frontend.** _(Feito: rota `/registrar`, link "Primeira vez?", `RegisterForm` e `registerUser.js` removidos.)_ Decisão de 10/11: o auto-registro foi **descontinuado** e só a Coordenação cadastra contas (`POST /api/users`, já existe e é protegido). O código ainda não acompanhou:
  - o [`App.jsx`](./frontend/src/app/App.jsx) ainda expõe `ROUTES.REGISTRAR` com a `RegisterPage`;
  - o `features/register/api/registerUser.js` chama `/api/users/register`, um endpoint que nunca existiu no backend;
  - o `LoginForm` ainda tem o link "Primeira vez?" para essa rota.

  Remover a rota e o link, e reaproveitar o formulário como "Cadastrar usuário" na aba Usuários da Coordenação (subtasks R2–R4, `feat/gestao-usuarios`).

- [ ] **Sem migrations.** Só existe o `backend/db/schema.sql`, que roda apenas na **primeira** subida do volume do Docker. Toda mudança de schema obriga o time inteiro a rodar `docker compose down -v` (já aconteceu no PR #14). Decidir entre:
  - criar `backend/db/migrations/00X_descricao.sql`, aplicados em ordem; ou
  - manter só o `schema.sql` e exigir, em todo PR que mexer nele, o aviso de recriar o banco.
- [ ] **Fuso horário indefinido** (D11 e B5 do `PLANO_INTEGRACAO_RESERVAS.md`). Nenhum `TZ` está configurado: o Node roda no horário do PC (UTC-3, `zone: 'local'` em `reservationServices.js`) e o MySQL do container em UTC. Efeitos vistos nas revisões:
  - `NOW()`/`CURDATE()` do MySQL ficam 3 h à frente do Node (PR #44);
  - testes que usam "agora + 1 h" quebram depois das 23 h (visto na revisão do PR #14).

  Escolher **uma** estratégia e documentar: fixar `TZ=America/Maceio` (fuso de Sergipe) no Node e no MySQL (`docker-compose.yml`), **ou** calcular "agora" no Node e passar como parâmetro `?` nas queries.

- [ ] **Cores fora da identidade (validar com a PO).** O fundo usa degradê azul → verde-menta (`--color-bg-to: #c4e7da` no [`global.css`](./frontend/src/app/styles/global.css)) e o chip de Saúde é verde. As cores de status (livre, pendente, ocupado) são de significado e podem ficar.

---

## 2. Banco de dados: o que falta modelar

- [ ] **Código do agendamento** (`reservas.codigo`, único), mostrado no card e na tela de sucesso. Formato decidido em 10/11: curto e legível, gerado pelo backend, como `SAU-2026-00042` e `TI-2026-00043` (D9). Até existir, o front mostra `#id`.
  - Sugestão de implementação: os exemplos da decisão são sequenciais entre as áreas, então dá para montar o código a partir do `id` da reserva, sem colisão e sem nova tentativa:
    ```js
    // prefixo: 'SAU' ou 'TI' (vem de areas.codigo)
    const codigo = `${prefixo}-${ano}-${String(id).padStart(5, '0')}`;
    ```
    Gravar com um `UPDATE` logo depois do `INSERT`, dentro da mesma transação.
- [ ] **Tabela `turmas`** (D3). Decisão da PO: as turmas vêm de **cadastro manual pela Coordenação**, e o passo 1 do Wizard lista as turmas do Docente.
  - Campos que o front já usa: curso, disciplina, período, turma, `qtd_alunos`, líder, `turno` (`MANHA`/`TARDE`/`NOITE`), modalidade, horário e `dias_semana` (o calendário destaca esses dias).
  - Rotas: `GET /api/turmas/minhas` (Docente) e cadastro/edição pela Coordenação.
  - Depois, `reservas` passa a guardar `turma_id` em vez de `curso`, `disciplina` e `qtd_alunos` soltos. Enquanto isso, o front envia os dados da turma escolhida.
- [ ] **PAP como arquivo** (D2, B7). Decisão: arquivo **obrigatório em Saúde** (JPG, PNG ou PDF, até 5 MB) mais um campo **opcional** "Código ou título da PAP". Hoje o backend espera `pap: { codigo, descricao }` e a tabela `paps` tem `codigo VARCHAR(30) NOT NULL`. Falta:
  - upload multipart (no `POST /api/reservations` ou em `POST /api/reservations/:id/pap`);
  - colunas do arquivo em `paps` e `codigo` opcional;
  - rota autenticada para visualizar o arquivo.
- [ ] **`reservas.qtd_alunos` obrigatório**, para permitir a checagem de capacidade e o fracionamento (o front envia `turma.qtd_alunos`, D4).

> Outras divergências do backend de reservas (grupos com horário explícito, conflito na criação, técnico só da própria área, bloco de 50 min, TI com 15 dias) estão em D1–D12 do `PLANO_INTEGRACAO_RESERVAS.md`.

- [ ] **Início e fim real da aula** (botões Começar/Finalizar, seção 3.3 do `PLANO_SUBTASKS_TELAS.md`). Sugestão de tabela:
  ```sql
  CREATE TABLE uso_laboratorio (
    id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    laboratorio_id INT UNSIGNED NOT NULL,
    reserva_bloco_id INT UNSIGNED NULL,
    iniciado_em DATETIME NOT NULL,
    fim_previsto DATETIME NOT NULL,
    encerrado_em DATETIME NULL,
    encerrado_por ENUM('TECNICO','SISTEMA') NULL,
    tecnico_id INT UNSIGNED NULL,
    INDEX idx_aberto (laboratorio_id, encerrado_em),
    FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id),
    FOREIGN KEY (reserva_bloco_id) REFERENCES reserva_blocos(id),
    FOREIGN KEY (tecnico_id) REFERENCES usuarios(id)
  );
  ```
- [ ] **Troca de senha no primeiro acesso:** coluna `usuarios.deve_trocar_senha BOOLEAN`, ligada quando a Coordenação cria a conta com senha temporária.

---

## 3. Status ao vivo e cron

**Decisão de arquitetura: "ocupado" é calculado na consulta, não guardado como estado.**

Um laboratório está ocupado agora se existir:

- um `uso_laboratorio` aberto (`encerrado_em IS NULL`); **ou**
- um `reserva_blocos` de reserva `APROVADA` cobrindo o horário atual.

Assim não existe uma coluna de status que possa ficar dessincronizada. O cron só fecha os usos manuais que passaram do horário (o técnico esqueceu de clicar em Finalizar):

```js
// backend/src/jobs/liberarLaboratorios.js
import cron from 'node-cron';
import { query } from '../config/db.js';

export async function liberarVencidos() {
  const r = await query(
    `UPDATE uso_laboratorio
        SET encerrado_em = NOW(), encerrado_por = 'SISTEMA'
      WHERE encerrado_em IS NULL AND fim_previsto <= NOW()`,
  );
  return r.affectedRows;
}

export function iniciarJobs() {
  return cron.schedule('* * * * *', () => liberarVencidos().catch(console.error), {
    timezone: 'America/Maceio',
  });
}
```

- [ ] Chamar `iniciarJobs()` **só no `server.js`**, nunca no `app.js`, para o job não rodar nos testes com supertest.
- [ ] Testar `liberarVencidos` isolado: unitário com `query` mockado e integração no banco de teste.
- [ ] Alinhar com a decisão de fuso da seção 1, porque o `NOW()` do MySQL precisa bater com o horário do Node.
- [ ] Se um dia houver mais de uma instância do backend, usar `GET_LOCK()` do MySQL para o job não rodar em dobro.

---

## 4. Endpoints que faltam (além de reservas)

As rotas de reservas que faltam (`/mine`, listagem com JOIN, detalhe, disponibilidade, upload da PAP) estão na seção 3.3 do `PLANO_INTEGRACAO_RESERVAS.md`. Aqui ficam as demais:

| Método | Rota                               | Quem pode            | Observação                                                                                 |
| ------ | ---------------------------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| GET    | `/api/reservations/codigo/:codigo` | todos os perfis      | Busca por código; Docente só encontra as próprias reservas                                 |
| GET    | `/api/turmas/minhas`               | DOCENTE              | Alimenta o passo 1 do Wizard (seção 2)                                                     |
| POST   | `/api/turmas` (e edição)           | COORDENACAO          | Cadastro manual de turmas (seção 2)                                                        |
| GET    | `/api/laboratorios/status-ao-vivo` | TECNICO, COORDENACAO | Alimenta o painel ao vivo; usa a regra da seção 3                                          |
| POST   | `/api/laboratorios/:id/iniciar`    | TECNICO, COORDENACAO | Cria o `uso_laboratorio`                                                                   |
| POST   | `/api/laboratorios/:id/encerrar`   | TECNICO, COORDENACAO | Fecha o `uso_laboratorio` com `encerrado_por = 'TECNICO'`                                  |
| POST   | `/api/users/import`                | COORDENACAO          | Upload de CSV (`multer` + `csv-parse`); responde `{ criados, erros: [{ linha, motivo }] }` |
| PUT    | `/api/users/me/senha`              | todos os perfis      | Troca de senha; desliga `deve_trocar_senha`                                                |

Junto com o cadastro e a importação de usuários:

- [ ] validar o domínio institucional do e-mail;
- [ ] salvar o e-mail sempre em minúsculas.

---

## 5. Testes que faltam

Quando os itens acima existirem, cobrir no mínimo:

- [ ] limite de 15 dias de antecedência e PAP (arquivo) obrigatória em Saúde;
- [ ] docente não vê reserva de outro docente;
- [ ] reserva sem token responde 401;
- [ ] status ao vivo com uso manual aberto, com bloco aprovado e com laboratório livre;
- [ ] cron fechando só os usos vencidos;
- [ ] testes que dependem de horário usando data fixa ou `jest.useFakeTimers().setSystemTime(...)`, para passarem a qualquer hora do dia.

---

## Ordem sugerida

1. Rebasear o #44 sobre o #14 (já mergeado) e decidir o fuso horário.
2. Decidir migrations e criar as colunas e tabelas da seção 2 (código, `turmas`, PAP, `uso_laboratorio`).
3. Status ao vivo + iniciar/encerrar + cron.
4. Busca por código.
5. Remover o auto-cadastro do front, depois cadastro pela Coordenação, importação por CSV e troca de senha.
