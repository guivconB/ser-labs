-- Migração LGPD: suporte a anonimização de usuário e registro de consentimentos explícitos
SET NAMES utf8mb4;

ALTER TABLE usuarios
  ADD COLUMN anonimizado_em DATETIME NULL AFTER must_change_password;

CREATE TABLE IF NOT EXISTS consentimentos_lgpd (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  tipo ENUM('TERMOS_USO', 'POLITICA_PRIVACIDADE') NOT NULL,
  versao VARCHAR(20) NOT NULL,
  aceito BOOLEAN NOT NULL DEFAULT TRUE,
  ip_origem VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  aceito_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_consentimentos_usuario (usuario_id, tipo, aceito_em),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);
