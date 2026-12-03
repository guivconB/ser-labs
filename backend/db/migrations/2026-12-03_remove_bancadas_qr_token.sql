-- Remove o índice único e a coluna qr_token da tabela bancadas (QR Code fora do escopo — Tarefa #34, Issue #37)
ALTER TABLE bancadas
  DROP INDEX qr_token,
  DROP COLUMN qr_token;
