-- Migration: adiciona coluna turma em reservas para guardar o nome/código digitado manualmente
ALTER TABLE reservas
  ADD COLUMN turma VARCHAR(60) NULL AFTER turma_id;
