-- Migração #19: tabela de notificações internas no header (sino).

CREATE TABLE notificacoes (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  unidade_id INT UNSIGNED NULL,
  tipo VARCHAR(64) NOT NULL,
  titulo VARCHAR(160) NOT NULL,
  mensagem VARCHAR(500) NOT NULL,
  link VARCHAR(255) NULL,
  lida BOOLEAN NOT NULL DEFAULT FALSE,
  lida_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notificacoes_usuario_unidade (usuario_id, unidade_id, lida, criado_em),
  INDEX idx_notificacoes_criado (criado_em),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE SET NULL
);
