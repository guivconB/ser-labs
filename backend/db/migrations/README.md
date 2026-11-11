# Migrations

Execute the SQL files in filename order against an existing SERLabs database after taking a backup.
The reservation integration migration preserves existing rows, backfills `reservas.codigo` from the
area/year/ID, and activates blocks for `PENDENTE` and `APROVADA` reservations so they remain occupied
under the current contract. The migration is intended for databases created before the corresponding
changes in `backend/db/schema.sql`; do not run it against a freshly recreated schema.
