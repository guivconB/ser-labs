-- Histórico de atividades do sistema (Tarefa #40)
-- Adiciona perfil do autor no momento da ação, resultado (SUCESSO/FALHA) e índice para consulta por resultado.
-- Não grava IP/navegador nem aplica expurgo automático (decisões pendentes com PO e jurídico).

ALTER TABLE audit_logs
  ADD COLUMN perfil VARCHAR(20) NULL AFTER usuario_id,
  ADD COLUMN resultado ENUM('SUCESSO','FALHA') NOT NULL DEFAULT 'SUCESSO' AFTER acao,
  ADD INDEX idx_audit_logs_resultado_data (resultado, criado_em);
