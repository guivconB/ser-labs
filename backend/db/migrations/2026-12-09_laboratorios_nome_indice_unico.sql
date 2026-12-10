-- Alinha o nome do índice único de laboratorios (unidade_id, area_id, nome).
--
-- A migration 2026-11-23_multi_unidade_instituicao.sql cria o índice como
-- uq_laboratorios_unidade_area_nome, mas o schema.sql o declarava sem nome, e o MySQL o chamava
-- de unidade_id. As colunas e a regra eram as mesmas; só o nome mudava conforme a origem do banco.
--
-- Bancos criados pelo schema.sql antigo: renomeia unidade_id para uq_laboratorios_unidade_area_nome.
-- Bancos que vieram da migration de 23/11 ou do schema.sql novo: não faz nada.
-- Pode rodar mais de uma vez.
SET @tem_indice_antigo := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'laboratorios'
    AND index_name = 'unidade_id'
);

SET @sql := IF(
  @tem_indice_antigo > 0,
  'ALTER TABLE laboratorios RENAME INDEX unidade_id TO uq_laboratorios_unidade_area_nome',
  'DO 0'
);

PREPARE renomeia_indice FROM @sql;
EXECUTE renomeia_indice;
DEALLOCATE PREPARE renomeia_indice;
