-- Trilha de auditoria para ações administrativas críticas (Tarefa #23)
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  unidade_id INT UNSIGNED NULL,
  usuario_id INT UNSIGNED NULL,
  acao VARCHAR(60) NOT NULL,
  entidade VARCHAR(60) NOT NULL,
  entidade_id INT UNSIGNED NULL,
  detalhes JSON NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_logs_unidade_data (unidade_id, criado_em),
  INDEX idx_audit_logs_entidade (entidade, entidade_id),
  INDEX idx_audit_logs_usuario (usuario_id, criado_em),
  CONSTRAINT fk_audit_logs_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE SET NULL,
  CONSTRAINT fk_audit_logs_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB;
