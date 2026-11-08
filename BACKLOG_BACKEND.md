# 🗂️ Backlog do Backend

O que ainda falta no backend do SERLabs e as decisões de arquitetura já discutidas. Complementa:

- [`PLANO_IMPLEMENTACAO_BACKEND.md`](./PLANO_IMPLEMENTACAO_BACKEND.md): setup inicial (MVC, Docker, Swagger, testes);
- [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md): telas do frontend e o contrato de dados que cada uma espera;
- [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md): como subir e recriar o banco.

> Levantamento feito sobre a `develop` em **08/11/2026** (`d55c9fe`). O módulo de reservas está em revisão nos PRs #14 (`feat/reservation`) e #44 (`feat/usuarios-perfis`) e não entra aqui. Quando um item for resolvido, marque o checkbox e cite o PR.

---

## 1. Pendências na `develop`

- [ ] **`GET /api/users/:id` aberto para qualquer usuário logado.** Em [`userRoutes.js`](./backend/src/routes/userRoutes.js), a rota só exige `authMiddleware`, então um docente lê os dados de qualquer usuário trocando o id. Deve liberar só o próprio usuário e a Coordenação. _(O PR #44 já corrige; se ele for dividido, a correção vai no PR de usuários.)_
- [ ] **Rota pública `/registrar` no frontend.** O [`App.jsx`](./frontend/src/app/App.jsx) expõe a `RegisterPage`, que chama `/api/users/register`, um endpoint que não existe. Além disso, pela regra de negócio, quem cadastra usuários é a Coordenação. Remover a rota pública e reaproveitar a tela como "Cadastrar usuário" na aba Usuários.
- [ ] **Sem migrations.** Só existe o `backend/db/schema.sql`, que roda apenas na **primeira** subida do volume do Docker. Toda mudança de schema obriga o time inteiro a rodar `docker compose down -v` (já aconteceu no PR #14). Decidir entre:
  - criar `backend/db/migrations/00X_descricao.sql`, aplicados em ordem; ou
  - manter só o `schema.sql` e exigir, em todo PR que mexer nele, o aviso de recriar o banco.
- [ ] **Fuso horário indefinido.** Nada fixa o fuso: o Node roda no horário do PC (UTC-3) e o MySQL do container em UTC. Efeitos já vistos nas revisões:
  - `NOW()`/`CURDATE()` do MySQL ficam 3 h à frente do Node (PR #44);
  - testes que usam "agora + 1 h" quebram depois das 23 h (PR #14).

  Escolher **uma** estratégia e documentar: fixar `TZ=America/Maceio` (fuso de Sergipe) no Node e no MySQL (`docker-compose.yml`), **ou** calcular "agora" no Node e passar como parâmetro `?` nas queries.

- [ ] **Cores fora da identidade (validar com a PO).** O fundo usa degradê azul → verde-menta (`--color-bg-to: #c4e7da` no [`global.css`](./frontend/src/app/styles/global.css)) e o chip de Saúde é verde. As cores de status (livre, pendente, ocupado) são de significado e podem ficar.

---

## 2. Banco de dados: o que falta modelar

- [ ] **Código do agendamento** (`reservas.codigo`, único), mostrado no card e usado na busca.
  - Formato sugerido: `AG-` + 6 caracteres de um alfabeto sem caracteres ambíguos. `AG-1234` (4 dígitos) daria só 9 mil combinações.
  - Gerado no backend, com nova tentativa se o banco responder `ER_DUP_ENTRY`:
    ```js
    import { randomBytes } from 'node:crypto';

    const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
    export const gerarCodigo = () =>
      'AG-' + Array.from(randomBytes(6), (b) => ALFABETO[b % ALFABETO.length]).join('');
    ```
- [ ] **Turno e código da turma** em `reservas`: `turno` e `codigo_turma VARCHAR(20)` (ex.: `ARA040NNA`). Confirmar com a PO se os turnos são Manhã/Tarde/Noite (como no Figma) ou só Manhã/Noite.
- [ ] **`reservas.qtd_alunos` obrigatório**, para permitir a checagem de capacidade e o fracionamento.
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

| Método | Rota                               | Quem pode            | Observação                                                                                 |
| ------ | ---------------------------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| GET    | `/api/reservas/codigo/:codigo`     | todos os perfis      | Docente só encontra as próprias reservas                                                   |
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

- [ ] limite de 15 dias de antecedência (Saúde) e PAP obrigatório;
- [ ] docente não vê reserva de outro docente;
- [ ] reserva sem token responde 401;
- [ ] status ao vivo com uso manual aberto, com bloco aprovado e com laboratório livre;
- [ ] cron fechando só os usos vencidos;
- [ ] testes que dependem de horário usando data fixa ou `jest.useFakeTimers().setSystemTime(...)`, para passarem a qualquer hora do dia.

---

## Ordem sugerida

1. Fechar os PRs de reservas (#14 / #44) e decidir o fuso horário.
2. Decidir migrations e criar as colunas e tabelas da seção 2.
3. Status ao vivo + iniciar/encerrar + cron.
4. Busca por código.
5. Cadastro, importação por CSV e troca de senha.
