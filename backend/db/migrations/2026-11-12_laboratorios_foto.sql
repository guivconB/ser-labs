-- Adiciona suporte a foto nos laboratórios (exibida no wizard de agendamento)
SET NAMES utf8mb4;

ALTER TABLE laboratorios
  ADD COLUMN foto_url VARCHAR(500) NULL AFTER descricao,
  ADD COLUMN foto_blob LONGBLOB NULL AFTER foto_url,
  ADD COLUMN foto_mime VARCHAR(50) NULL AFTER foto_blob;
