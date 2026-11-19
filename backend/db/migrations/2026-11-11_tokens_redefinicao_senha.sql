-- Para bancos já criados (o schema.sql só roda na primeira criação do volume).
-- Tabela dos links de "esqueci a senha". Sem ela, as rotas /users/esqueci-senha e
-- /users/redefinir-senha respondem 500.
CREATE TABLE tokens_redefinicao_senha (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira_em DATETIME NOT NULL,
  usado_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_usuario (usuario_id, criado_em),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);
