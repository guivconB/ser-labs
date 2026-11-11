-- Integração do backend de reservas.
-- Execute em banco existente após backup. As colunas novas são opcionais para
-- registros antigos; o backfill abaixo gera códigos determinísticos.

ALTER TABLE reservas
  ADD COLUMN codigo VARCHAR(20) NULL UNIQUE;

ALTER TABLE paps
  ADD COLUMN nome_arquivo VARCHAR(255) NULL,
  ADD COLUMN mime_type VARCHAR(100) NULL,
  ADD COLUMN tamanho_bytes INT UNSIGNED NULL,
  ADD COLUMN conteudo LONGBLOB NULL;

ALTER TABLE paps
  MODIFY codigo VARCHAR(30) NULL;

CREATE TABLE turmas (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  docente_id INT UNSIGNED NOT NULL,
  curso VARCHAR(120) NOT NULL,
  disciplina VARCHAR(120) NULL,
  periodo VARCHAR(30) NULL,
  turma VARCHAR(60) NOT NULL,
  qtd_alunos SMALLINT UNSIGNED NOT NULL,
  lider VARCHAR(120) NULL,
  turno ENUM('MANHA','TARDE','NOITE') NULL,
  modalidade VARCHAR(60) NULL,
  horario VARCHAR(120) NULL,
  dias_semana VARCHAR(60) NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (docente_id) REFERENCES usuarios(id),
  INDEX idx_turmas_docente (docente_id, ativo)
);

UPDATE areas
SET antecedencia_max_dias = 15
WHERE codigo = 'TI';

UPDATE reservas r
JOIN laboratorios l ON l.id = r.laboratorio_id
JOIN areas a ON a.id = l.area_id
SET r.codigo = CONCAT(
  CASE a.codigo WHEN 'SAUDE' THEN 'SAU' ELSE 'TI' END,
  '-', YEAR(r.criado_em), '-', LPAD(r.id, 5, '0')
)
WHERE r.codigo IS NULL;

UPDATE reserva_blocos rb
JOIN reservas r ON r.id = rb.reserva_id
SET rb.ativo = TRUE
WHERE r.status IN ('PENDENTE', 'APROVADA');

ALTER TABLE reserva_blocos
  MODIFY ativo BOOLEAN NOT NULL DEFAULT TRUE;
