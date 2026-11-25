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
