# 🗂️ Backlog do Backend

O que ainda falta no backend do SERLabs e as decisões de arquitetura já tomadas. Complementa:

- [`PLANO_IMPLEMENTACAO_BACKEND.md`](./PLANO_IMPLEMENTACAO_BACKEND.md): setup inicial (MVC, Docker, Swagger, testes);
- [`PLANO_SUBTASKS_TELAS.md`](./PLANO_SUBTASKS_TELAS.md): telas do frontend e o contrato de dados que cada uma espera;
- [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md): como subir, recriar e migrar o banco;
- [`PLANO_INTEGRACAO_RESERVAS.md`](./PLANO_INTEGRACAO_RESERVAS.md): divergências D1–D12 entre o backend de reservas, o front e as decisões da PO.

> Levantamento atualizado em **11/11/2026** sobre a `develop` (`0117509`). Quando um item for resolvido, marque o checkbox e cite o PR.

---

## 1. Já resolvido (para não refazer)

- [x] **`GET /api/users/:id`** só responde para o próprio usuário ou para a Coordenação (PR #58).
- [x] **Auto-cadastro público removido do front.** Só a Coordenação cria contas (`POST /api/users`).
- [x] **Migrations.** Existe `backend/db/migrations/`, com os arquivos aplicados em ordem sobre um banco já existente (leia o `README.md` da pasta e faça backup antes). Veja a seção "Migrations" do [`BANCO_DE_DADOS.md`](./BANCO_DE_DADOS.md).
- [x] **Fuso horário.** O `backend/src/config/env.js` fixa `TZ=America/Maceio` por padrão e o `docker-compose.yml` faz o mesmo no MySQL. `NOW()` e o Node agora concordam.
- [x] **Código do agendamento** (`reservas.codigo`, único), no formato `SAU-2026-00042`. A migration preenche os códigos das reservas antigas.
- [x] **Turmas.** Tabela `turmas` com `GET /api/turmas/minhas` (Docente) e CRUD `/api/turmas` (Coordenação).
- [x] **PAP como arquivo.** `paps` guarda `nome_arquivo` e `mime_type`, o `codigo` ficou opcional e o arquivo é baixado em `GET /api/reservations/:id/pap`.
- [x] **Troca de senha no primeiro acesso.** `usuarios.must_change_password` e `PUT /api/users/me/password`.
- [x] **Quantidade de alunos** vem da turma (`turmas.qtd_alunos`), então não precisa ser obrigatória em `reservas`.
- [x] **Justificativa obrigatória na rejeição.** `PATCH /api/reservations/:id/reject` exige justificativa não vazia de até 2000 caracteres (D8).

---

## 2. Pendências

- [ ] **`reservas.turma_id`.** Hoje a reserva ainda guarda `curso`, `disciplina` e `qtd_alunos` soltos, e o front envia os dados da turma escolhida. Quando existir, o Wizard passa a enviar só o id.
- [ ] **Cores fora da identidade (validar com a PO).** O fundo usa degradê azul → verde-menta (`--color-bg-to: #c4e7da` em [`global.css`](./frontend/src/app/styles/global.css)) e o chip de Saúde é verde. As cores de status (livre, pendente, ocupado) são de significado e podem ficar.
- [ ] **Relatórios de ocupação** (aba Relatórios da Coordenação). A interface do PR #67 chama `GET /api/relatorios/ocupacao?area=&mes_ano=` e espera `{ ocupacaoGeral: { percentual, saude, tecnologia }, horasReservadas, docentesTop: [{ nome, horas }], horariosPico: [{ horario, solicitacoes }] }`. Dá para calcular tudo a partir de `reserva_blocos` com status `APROVADA`. Confirmar o contrato com o front antes de criar a rota.
- [x] **Início e fim real da aula e feedbacks** (botões Começar/Finalizar e modal de feedback, seção 3.3 do `PLANO_SUBTASKS_TELAS.md`). Implementado com rotas `POST /api/reserva-blocos/:id/inicio`, `POST /api/reserva-blocos/:id/fim` e `POST /api/feedbacks`, tabelas `uso_laboratorio` e `feedbacks`. O cron foi descartado: a situação da aula (`NAO_INICIADA`, `EM_ANDAMENTO`, `FINALIZADA`) e a ocupação ao vivo são calculadas dinamicamente na consulta.
  ```sql
  CREATE TABLE uso_laboratorio (
    id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    reserva_bloco_id INT UNSIGNED NOT NULL UNIQUE,
    laboratorio_id INT UNSIGNED NOT NULL,
    iniciado_em DATETIME NOT NULL,
    iniciado_por INT UNSIGNED NOT NULL,
    encerrado_em DATETIME NULL,
    encerrado_por INT UNSIGNED NULL,
    INDEX idx_aberto (laboratorio_id, encerrado_em),
    FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id) ON DELETE CASCADE,
    FOREIGN KEY (reserva_bloco_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
    FOREIGN KEY (iniciado_por) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (encerrado_por) REFERENCES usuarios(id) ON DELETE SET NULL
  );
  ```
  Entrou como migration `backend/db/migrations/2026-11-12_aula_e_feedback.sql` **e** no `schema.sql`.

---

## 3. Status ao vivo e cron

> **Atualização:** O cron foi descartado. O status ao vivo e a situação da aula são calculados dinamicamente na consulta, sem tabela de cron nem agendamento em background.

Ainda não existe rota de status ao vivo, nem o `node-cron` está instalado.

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
- [ ] Se um dia houver mais de uma instância do backend, usar `GET_LOCK()` do MySQL para o job não rodar em dobro.

---

## 4. Endpoints que faltam

| Método | Rota                               | Quem pode            | Observação                                                                                                          |
| ------ | ---------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/reservations/codigo/:codigo` | todos os perfis      | Busca por código; Docente só encontra as próprias reservas                                                          |
| GET    | `/api/laboratorios/status-ao-vivo` | TECNICO, COORDENACAO | Alimenta o painel ao vivo; usa a regra da seção 3                                                                   |
| POST   | `/api/laboratorios/:id/iniciar`    | TECNICO, COORDENACAO | Cria o `uso_laboratorio`                                                                                            |
| POST   | `/api/laboratorios/:id/encerrar`   | TECNICO, COORDENACAO | Fecha o `uso_laboratorio` com `encerrado_por = 'TECNICO'`                                                           |
| POST   | `/api/users/import`                | COORDENACAO          | Upload de CSV (`multer` já está instalado; falta o `csv-parse`); responde `{ criados, erros: [{ linha, motivo }] }` |

Junto com o cadastro e a importação de usuários, confirmar se já estão cobertos:

- [ ] validar o domínio institucional do e-mail;
- [ ] salvar o e-mail sempre em minúsculas.

---

## 5. Testes que faltam

Quando os itens acima existirem, cobrir no mínimo:

- [ ] status ao vivo com uso manual aberto, com bloco aprovado e com laboratório livre;
- [ ] cron fechando só os usos vencidos;
- [ ] testes que dependem de horário usando data fixa ou `jest.useFakeTimers().setSystemTime(...)`, para passarem a qualquer hora do dia (veja as armadilhas no [`TESTES.md`](./TESTES.md)).

---

## Ordem sugerida

1. Status ao vivo + iniciar/encerrar + cron (seções 2, 3 e 4).
2. `reservas.turma_id`.
3. Busca por código.
4. Importação de usuários por CSV.
