# Migrations

Execute the SQL files in filename order against an existing SERLabs database after taking a backup.
The reservation integration migration preserves existing rows, backfills `reservas.codigo` from the
area/year/ID, and activates blocks for `PENDENTE` and `APROVADA` reservations so they remain occupied
under the current contract. The migration is intended for databases created before the corresponding
changes in `backend/db/schema.sql`; do not run it against a freshly recreated schema.

`2026-11-12_corrige_acentos_dados_iniciais.sql` fixes the accents of the initial rows (`areas.nome`
and the Coordenação account) in databases created before `SET NAMES utf8mb4` was added to
`schema.sql`. It is safe to run more than once. On Windows/PowerShell, copy the file into the
container and run it there (see "Dados de teste para o modo real" in `COMO_RODAR.md`).

`2026-11-24_solicitacoes_troca.sql` creates the `solicitacoes_troca` table used by the schedule swap routes (`/api/trocas`). It only adds a table, so it is safe on any database created before it.

## Lista das migrations (em ordem)

Aplique somente as que o seu banco ainda não tem, sempre na ordem do nome e depois de um backup. Num volume novo, o `schema.sql` já traz tudo.

| Arquivo                                         | O que faz                                                                                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `2026-11-11_notification_outbox.sql`            | Cria a fila `notification_outbox` dos emails de reserva.                                                                                     |
| `2026-11-11_reservas_integracao.sql`            | Integração do backend de reservas: `reservas.codigo`, PAP como arquivo (`paps`), tabela `turmas` e blocos ativos para pendentes e aprovadas. |
| `2026-11-11_tokens_redefinicao_senha.sql`       | Cria `tokens_redefinicao_senha` ("esqueci a senha").                                                                                         |
| `2026-11-11_usuarios_must_change_password.sql`  | Adiciona `usuarios.must_change_password` (troca da senha temporária no primeiro acesso).                                                     |
| `2026-11-12_aula_e_feedback.sql`                | Cria `uso_laboratorio` (início e fim de aula) e `feedbacks`.                                                                                 |
| `2026-11-12_corrige_acentos_dados_iniciais.sql` | Corrige acentos das linhas iniciais. Pode rodar mais de uma vez.                                                                             |
| `2026-11-12_laboratorios_foto.sql`              | Adiciona a foto do laboratório.                                                                                                              |
| `2026-11-12_lgpd_conformidade.sql`              | LGPD: `usuarios.anonimizado_em` e a tabela `consentimentos_lgpd`.                                                                            |
| `2026-11-23_multi_unidade_instituicao.sql`      | Cria `instituicoes`, `unidades` e `usuario_unidades`, e adiciona `unidade_id` em usuários, laboratórios, turmas e reservas.                  |
| `2026-11-24_solicitacoes_troca.sql`             | Cria `solicitacoes_troca` (troca de horário entre Docentes).                                                                                 |
| `2026-11-25_notificacoes.sql`                   | Cria `notificacoes` (sino do header).                                                                                                        |
| `2026-11-25_object_storage_refs.sql`            | Adiciona as colunas de Object Storage em `laboratorios` e `paps`; as colunas `LONGBLOB` ficam para ler registros antigos.                    |
| `2026-11-25_reservas_turma_id.sql`              | Adiciona `reservas.turma_id` (`NULL` nas reservas antigas).                                                                                  |
| `2026-11-26_reservas_turma.sql`                 | Adiciona `reservas.turma` (`VARCHAR(60) NULL`) para reservas sem `turma_id` com turma digitada manualmente.                                  |
