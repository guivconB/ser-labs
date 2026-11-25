-- Migração #6: referências para Object Storage (S3/R2) em laboratorios (foto) e paps.
-- As colunas LONGBLOB (foto_blob e conteudo) são mantidas temporariamente para leitura de registros legados.

ALTER TABLE laboratorios
  ADD COLUMN foto_storage_key VARCHAR(255) NULL AFTER foto_mime,
  ADD COLUMN foto_storage_provider VARCHAR(32) NULL AFTER foto_storage_key;

ALTER TABLE paps
  ADD COLUMN storage_key VARCHAR(255) NULL AFTER tamanho_bytes,
  ADD COLUMN storage_provider VARCHAR(32) NULL AFTER storage_key;
