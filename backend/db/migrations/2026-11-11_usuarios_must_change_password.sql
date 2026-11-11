-- Para bancos já criados (o schema.sql só roda na primeira criação do volume).
-- Contas já existentes continuam com FALSE: só novas contas criadas pela Coordenação exigem troca.
ALTER TABLE usuarios
  ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE AFTER ativo;
