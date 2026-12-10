-- Troca de horário entre Docentes (decisão de 24/11/2026). O Docente pede o bloco aprovado de
-- outro professor e, opcionalmente, oferece um bloco aprovado dele no mesmo laboratório (MUTUA).
-- Sem oferta (CESSAO), quem pede informa curso, disciplina, alunos e código da PAP e, se aceita,
-- o bloco passa para uma reserva nova, já aprovada. A troca vale quando o outro professor aceita
-- (sem aval do Técnico) e só enquanto os dois horários estiverem fora da antecedência mínima da
-- área (72 h); depois disso o pedido expira. Data e hora dos blocos ficam copiadas no pedido para
-- o histórico continuar certo depois que a troca troca os horários.
CREATE TABLE IF NOT EXISTS solicitacoes_troca (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  unidade_id INT UNSIGNED NOT NULL DEFAULT 1,
  tipo ENUM('MUTUA','CESSAO') NOT NULL,
  status ENUM('PENDENTE','ACEITA','RECUSADA','CANCELADA','EXPIRADA') NOT NULL DEFAULT 'PENDENTE',
  solicitante_id INT UNSIGNED NOT NULL,
  destinatario_id INT UNSIGNED NOT NULL,
  laboratorio_id INT UNSIGNED NOT NULL,
  reserva_alvo_id INT UNSIGNED NULL,
  bloco_alvo_id INT UNSIGNED NOT NULL,
  alvo_data DATE NOT NULL,
  alvo_hora_inicio TIME NOT NULL,
  alvo_hora_fim TIME NOT NULL,
  bloco_oferecido_id INT UNSIGNED NULL,
  oferecido_data DATE NULL,
  oferecido_hora_inicio TIME NULL,
  oferecido_hora_fim TIME NULL,
  curso VARCHAR(120) NULL,                               -- só CESSAO: dados da reserva nova
  disciplina VARCHAR(120) NULL,
  qtd_alunos SMALLINT UNSIGNED NULL,
  pap_codigo VARCHAR(30) NULL,
  mensagem VARCHAR(500) NULL,
  resposta VARCHAR(500) NULL,
  reserva_criada_id INT UNSIGNED NULL,                   -- CESSAO aceita
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  respondido_em DATETIME NULL,
  INDEX idx_trocas_destinatario (destinatario_id, status, criado_em),
  INDEX idx_trocas_solicitante (solicitante_id, status, criado_em),
  INDEX idx_trocas_alvo (bloco_alvo_id, status),
  INDEX idx_trocas_oferecido (bloco_oferecido_id, status),
  INDEX idx_solicitacoes_troca_unidade_status (unidade_id, status),
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (solicitante_id) REFERENCES usuarios(id),
  FOREIGN KEY (destinatario_id) REFERENCES usuarios(id),
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id),
  FOREIGN KEY (reserva_alvo_id) REFERENCES reservas(id) ON DELETE SET NULL,
  FOREIGN KEY (bloco_alvo_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
  FOREIGN KEY (bloco_oferecido_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
  FOREIGN KEY (reserva_criada_id) REFERENCES reservas(id) ON DELETE SET NULL
);
