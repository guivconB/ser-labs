-- Vincula reservas à tabela turmas, mantendo NULL para reservas antigas.
ALTER TABLE reservas
  ADD COLUMN turma_id INT UNSIGNED NULL AFTER laboratorio_id,
  ADD INDEX idx_reservas_turma (turma_id),
  ADD CONSTRAINT fk_reservas_turma FOREIGN KEY (turma_id) REFERENCES turmas(id);
