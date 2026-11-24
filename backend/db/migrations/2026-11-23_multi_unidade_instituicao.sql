-- Migração Multi-Instituição e Multi-Unidade (Frente 1 - Tarefa #3)
-- Cria instituicoes, unidades e usuario_unidades; adiciona unidade_id em usuarios,
-- laboratorios, turmas e reservas; ajusta constraint UNIQUE de laboratorios para escopo por unidade.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS instituicoes (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  codigo VARCHAR(30) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  cnpj VARCHAR(18) NULL UNIQUE,
  dominio_email VARCHAR(120) NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO instituicoes (id, codigo, nome, dominio_email) VALUES
  (1, 'SER', 'Ser Educacional / UNINASSAU', 'serlabs.edu.br');

CREATE TABLE IF NOT EXISTS unidades (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  instituicao_id INT UNSIGNED NOT NULL DEFAULT 1,
  codigo VARCHAR(30) NOT NULL,
  nome VARCHAR(120) NOT NULL,
  cidade VARCHAR(80) NOT NULL,
  uf CHAR(2) NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'America/Maceio',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (instituicao_id, codigo),
  INDEX idx_unidades_instituicao (instituicao_id, ativo),
  FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
);

INSERT IGNORE INTO unidades (id, instituicao_id, codigo, nome, cidade, uf, timezone) VALUES
  (1, 1, 'AJU', 'Unidade Aracaju', 'Aracaju', 'SE', 'America/Maceio');

ALTER TABLE usuarios
  ADD COLUMN unidade_id INT UNSIGNED NOT NULL DEFAULT 1 AFTER id,
  ADD INDEX idx_usuarios_unidade (unidade_id, ativo),
  ADD CONSTRAINT fk_usuarios_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id);

CREATE TABLE IF NOT EXISTS usuario_unidades (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  unidade_id INT UNSIGNED NOT NULL,
  perfil ENUM('DOCENTE','TECNICO','COORDENACAO') NOT NULL,
  area_id TINYINT UNSIGNED NULL,
  padrao BOOLEAN NOT NULL DEFAULT FALSE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (usuario_id, unidade_id),
  INDEX idx_usuario_unidades_unidade (unidade_id, ativo),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (area_id) REFERENCES areas(id)
);

INSERT IGNORE INTO usuario_unidades (usuario_id, unidade_id, perfil, area_id, padrao, ativo)
SELECT id, unidade_id, perfil, area_id, TRUE, ativo FROM usuarios;

ALTER TABLE laboratorios
  ADD COLUMN unidade_id INT UNSIGNED NOT NULL DEFAULT 1 AFTER id,
  ADD INDEX idx_laboratorios_area (area_id),
  DROP INDEX area_id,
  ADD UNIQUE KEY uq_laboratorios_unidade_area_nome (unidade_id, area_id, nome),
  ADD INDEX idx_laboratorios_unidade (unidade_id, area_id, ativo),
  ADD CONSTRAINT fk_laboratorios_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id);

ALTER TABLE turmas
  ADD COLUMN unidade_id INT UNSIGNED NOT NULL DEFAULT 1 AFTER id,
  ADD INDEX idx_turmas_unidade (unidade_id, docente_id, ativo),
  ADD CONSTRAINT fk_turmas_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id);

ALTER TABLE reservas
  ADD COLUMN unidade_id INT UNSIGNED NOT NULL DEFAULT 1 AFTER id,
  MODIFY COLUMN codigo VARCHAR(32) NULL,
  ADD INDEX idx_reservas_unidade (unidade_id, status, criado_em),
  ADD CONSTRAINT fk_reservas_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id);
