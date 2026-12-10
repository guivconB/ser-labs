-- Conta ADMIN padrão do ambiente de desenvolvimento.
--
-- Roda sozinha no `docker compose up` quando o volume do MySQL é criado (montada no
-- docker-compose.yml como 02-admin-padrao.sql, logo depois do schema.sql). Também faz parte
-- do seed de homologação (`npm run db:seed`), para quem já tem o volume criado.
--
-- Login: administrador@serlabs.edu.br / admin123
--
-- NÃO use em produção: a senha é pública. Por isso ela fica fora do schema.sql; em produção
-- a conta ADMIN é criada com `npm run admin:criar` (senha digitada e troca no primeiro acesso).
--
-- Pode rodar mais de uma vez: INSERT IGNORE não duplica nem sobrescreve a conta.
-- Como as contas criadas pelo `npm run admin:criar`, o ADMIN não tem vínculo em usuario_unidades.

-- O Docker roda este arquivo pelo cliente mysql, que por padrão lê o texto como latin1:
-- sem esta linha, "Administração" ficaria com acento corrompido.
SET NAMES utf8mb4;

INSERT IGNORE INTO usuarios (unidade_id, nome, email, senha_hash, perfil, setor) VALUES
  (1, 'Administrador do Sistema', 'administrador@serlabs.edu.br',
   '$2b$10$UID016Q9yGsd3QJVxE1EDeB70/2HkeqRVGhstJhhpG6i5YWpzqK2u', 'ADMIN', 'Administração do Sistema');
