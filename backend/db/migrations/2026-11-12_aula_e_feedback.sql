-- Criação das tabelas de início/fim de aula (uso_laboratorio) e feedbacks.
-- Decisão da PO: qualquer usuário autenticado pode iniciar e finalizar aula.
-- O status da aula e a ocupação do laboratório são calculados na consulta (sem tabela de cron).

CREATE TABLE IF NOT EXISTS uso_laboratorio (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_bloco_id INT UNSIGNED NOT NULL UNIQUE,
  laboratorio_id INT UNSIGNED NOT NULL,
  iniciado_em DATETIME NOT NULL,
  iniciado_por INT UNSIGNED NOT NULL,
  encerrado_em DATETIME NULL,
  encerrado_por INT UNSIGNED NULL,
  INDEX idx_uso_laboratorio_aberto (laboratorio_id, encerrado_em),
  FOREIGN KEY (reserva_bloco_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id),
  FOREIGN KEY (iniciado_por) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (encerrado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS feedbacks (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_bloco_id INT UNSIGNED NOT NULL,
  usuario_id INT UNSIGNED NOT NULL,
  nota TINYINT UNSIGNED NOT NULL,
  comentario VARCHAR(500) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (nota BETWEEN 1 AND 5),
  UNIQUE (reserva_bloco_id, usuario_id),
  FOREIGN KEY (reserva_bloco_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);
