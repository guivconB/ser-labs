-- Índices complementares para os filtros e ordenação de GET /api/auditoria (Tarefa #37)
ALTER TABLE audit_logs
  ADD INDEX idx_audit_logs_acao_data (acao, criado_em),
  ADD INDEX idx_audit_logs_entidade_data (entidade, criado_em),
  ADD INDEX idx_audit_logs_criado_em (criado_em);
