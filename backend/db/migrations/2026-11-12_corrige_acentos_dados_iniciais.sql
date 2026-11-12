-- Corrige os acentos dos dados iniciais em bancos criados antes de 12/11/2026.
-- O schema.sql rodava sem SET NAMES e gravava "Saúde" como "SaÃºde".
-- Pode rodar mais de uma vez: só altera as linhas que ainda estão com o texto original.

SET NAMES utf8mb4;

UPDATE areas SET nome = 'Saúde' WHERE codigo = 'SAUDE';
UPDATE areas SET nome = 'Tecnologia da Informação' WHERE codigo = 'TI';

UPDATE usuarios
SET nome = 'Coordenação Geral', setor = 'Administração Geral'
WHERE email = 'coordenacao@serlabs.edu.br'
  AND nome LIKE 'Coordena%Geral'
  AND nome <> 'Coordenação Geral';
