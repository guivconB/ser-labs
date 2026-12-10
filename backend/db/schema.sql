-- SERLabs - schema MySQL 8
-- Banco: serlabs_db

-- O Docker roda este arquivo pelo cliente mysql, que por padrão lê o texto como latin1.
-- Sem esta linha, os acentos dos dados iniciais ("Saúde", "Coordenação") ficam corrompidos.
SET NAMES utf8mb4;

CREATE TABLE instituicoes (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  codigo VARCHAR(30) NOT NULL UNIQUE,
  nome VARCHAR(120) NOT NULL,
  cnpj VARCHAR(18) NULL UNIQUE,
  dominio_email VARCHAR(120) NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO instituicoes (id, codigo, nome, dominio_email) VALUES
  (1, 'SER', 'Ser Educacional / UNINASSAU', 'serlabs.edu.br');

CREATE TABLE unidades (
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

INSERT INTO unidades (id, instituicao_id, codigo, nome, cidade, uf, timezone) VALUES
  (1, 1, 'AJU', 'Unidade Aracaju', 'Aracaju', 'SE', 'America/Maceio');

CREATE TABLE areas (
  id TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  codigo ENUM('SAUDE','TI') NOT NULL UNIQUE,
  nome VARCHAR(60) NOT NULL,
  antecedencia_min_horas SMALLINT UNSIGNED NOT NULL DEFAULT 72,
  antecedencia_max_dias SMALLINT UNSIGNED NULL,              -- Saúde e TI = 15
  lotacao_padrao SMALLINT UNSIGNED NULL,                 -- Capacidade máxima de alunos por grupo
  duracao_bloco_min SMALLINT UNSIGNED NULL,              -- Saúde = 50
  buffer_min SMALLINT UNSIGNED NOT NULL DEFAULT 5,
  max_datas_por_reserva SMALLINT UNSIGNED NOT NULL DEFAULT 10  -- trava de bloqueio em massa
);

INSERT INTO areas (codigo, nome, antecedencia_max_dias, lotacao_padrao, duracao_bloco_min) VALUES
  ('SAUDE', 'Saúde', 15, 35, 50),
  ('TI', 'Tecnologia da Informação', 15, NULL, NULL);

CREATE TABLE usuarios (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  unidade_id INT UNSIGNED NOT NULL DEFAULT 1,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  matricula VARCHAR(30) NULL UNIQUE,
  perfil ENUM('DOCENTE','TECNICO','COORDENACAO','ADMIN') NOT NULL,
  curso_vinculado VARCHAR(120) NULL,                     -- Docente
  setor VARCHAR(80) NULL,                                -- Coordenação
  turno ENUM('MANHA','TARDE','NOITE') NULL,              -- Técnico
  area_id TINYINT UNSIGNED NULL,                         -- área de atuação (técnico/coordenação)
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,   -- TRUE enquanto a senha for a temporária
  anonimizado_em DATETIME NULL,                          -- preenchido quando o titular solicita exclusão/anonimização (LGPD)
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_usuarios_unidade (unidade_id, ativo),
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (area_id) REFERENCES areas(id)
);

CREATE TABLE usuario_unidades (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  unidade_id INT UNSIGNED NOT NULL,
  perfil ENUM('DOCENTE','TECNICO','COORDENACAO','ADMIN') NOT NULL,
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

-- Registro de consentimento explícito do titular (LGPD Art. 7º e 8º)
CREATE TABLE consentimentos_lgpd (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  tipo ENUM('TERMOS_USO', 'POLITICA_PRIVACIDADE') NOT NULL,
  versao VARCHAR(20) NOT NULL,
  aceito BOOLEAN NOT NULL DEFAULT TRUE,
  ip_origem VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  aceito_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_consentimentos_usuario (usuario_id, tipo, aceito_em),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- "Esqueci a senha": cada pedido gera um token de uso único enviado por email.
-- Só o hash (SHA-256) é guardado; o token em si existe apenas no link.
CREATE TABLE tokens_redefinicao_senha (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira_em DATETIME NOT NULL,
  usado_em DATETIME NULL,                                -- preenchido ao usar ou ao ser substituído por um pedido novo
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_usuario (usuario_id, criado_em),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE laboratorios (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  unidade_id INT UNSIGNED NOT NULL DEFAULT 1,
  area_id TINYINT UNSIGNED NOT NULL,
  nome VARCHAR(100) NOT NULL,
  localizacao VARCHAR(120) NULL,
  capacidade SMALLINT UNSIGNED NOT NULL,
  descricao TEXT NULL,
  foto_url VARCHAR(500) NULL,
  foto_blob LONGBLOB NULL,
  foto_mime VARCHAR(50) NULL,
  foto_storage_key VARCHAR(255) NULL,
  foto_storage_provider VARCHAR(32) NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE KEY uq_laboratorios_unidade_area_nome (unidade_id, area_id, nome),
  INDEX idx_laboratorios_unidade (unidade_id, area_id, ativo),
  INDEX idx_laboratorios_area (area_id),
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (area_id) REFERENCES areas(id)
);

CREATE TABLE bancadas (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  laboratorio_id INT UNSIGNED NOT NULL,
  codigo VARCHAR(30) NOT NULL,
  UNIQUE (laboratorio_id, codigo),
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id)
);

CREATE TABLE equipamentos (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  laboratorio_id INT UNSIGNED NOT NULL,
  bancada_id INT UNSIGNED NULL,
  nome VARCHAR(120) NOT NULL,
  descricao TEXT NULL,
  patrimonio VARCHAR(40) NULL UNIQUE,
  quantidade SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  estado ENUM('OPERACIONAL','EM_MANUTENCAO','INATIVO') NOT NULL DEFAULT 'OPERACIONAL',
  atualizado_por INT UNSIGNED NULL,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id),
  FOREIGN KEY (bancada_id) REFERENCES bancadas(id),
  FOREIGN KEY (atualizado_por) REFERENCES usuarios(id)
);

CREATE TABLE turmas (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  unidade_id INT UNSIGNED NOT NULL DEFAULT 1,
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
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id),
  INDEX idx_turmas_docente (docente_id, ativo),
  INDEX idx_turmas_unidade (unidade_id, docente_id, ativo)
);

-- Reserva do docente: um laboratório, várias datas (ver reserva_blocos)
CREATE TABLE reservas (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  unidade_id INT UNSIGNED NOT NULL DEFAULT 1,
  codigo VARCHAR(32) NULL UNIQUE,
  docente_id INT UNSIGNED NOT NULL,
  laboratorio_id INT UNSIGNED NOT NULL,
  turma_id INT UNSIGNED NULL,
  turma VARCHAR(60) NULL,
  status ENUM('PENDENTE','APROVADA','REJEITADA','CANCELADA') NOT NULL DEFAULT 'PENDENTE',
  -- curso é obrigatório para todas as áreas; disciplina é obrigatória para Saúde (validação da aplicação)
  curso VARCHAR(120) NULL,
  disciplina VARCHAR(120) NULL,
  qtd_alunos SMALLINT UNSIGNED NULL,
  observacao TEXT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_status (status, criado_em),
  INDEX idx_reservas_unidade (unidade_id, status, criado_em),
  INDEX idx_reservas_turma (turma_id),
  FOREIGN KEY (unidade_id) REFERENCES unidades(id),
  FOREIGN KEY (docente_id) REFERENCES usuarios(id),
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id),
  FOREIGN KEY (turma_id) REFERENCES turmas(id)
);

-- Eventos persistidos junto com a mutação de domínio e processados após o commit.
CREATE TABLE notification_outbox (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  event_type VARCHAR(64) NOT NULL,
  reservation_id INT UNSIGNED NOT NULL,
  actor_id INT UNSIGNED NULL,
  idempotency_key VARCHAR(191) NOT NULL,
  payload JSON NOT NULL,
  status ENUM('PENDING', 'PROCESSING', 'SENT') NOT NULL DEFAULT 'PENDING',
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processing_started_at DATETIME(3) NULL,
  sent_at DATETIME(3) NULL,
  last_error TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT uq_notification_outbox_idempotency_key UNIQUE (idempotency_key),
  INDEX idx_notification_outbox_available (status, available_at, id),
  INDEX idx_notification_outbox_processing (status, processing_started_at, id),
  INDEX idx_notification_outbox_reservation (reservation_id, created_at),
  FOREIGN KEY (reservation_id) REFERENCES reservas(id),
  FOREIGN KEY (actor_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

-- Documento associado à reserva (LabPap); texto livre, 0..1 por reserva
CREATE TABLE paps (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_id INT UNSIGNED NOT NULL UNIQUE,
  codigo VARCHAR(30) NULL,
  descricao TEXT NULL,
  nome_arquivo VARCHAR(255) NULL,
  mime_type VARCHAR(100) NULL,
  tamanho_bytes INT UNSIGNED NULL,
  storage_key VARCHAR(255) NULL,
  storage_provider VARCHAR(32) NULL,
  conteudo LONGBLOB NULL,                              -- Upload em memória, limitado a 5 MB pela API (legado / fallback db)
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reserva_id) REFERENCES reservas(id) ON DELETE CASCADE
);

-- Cada linha = um grupo em uma data/horário. PENDENTE e APROVADA ocupam horário.
CREATE TABLE reserva_blocos (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_id INT UNSIGNED NOT NULL,
  laboratorio_id INT UNSIGNED NOT NULL,                  -- denormalizado p/ checar conflito
  data DATE NOT NULL,
  hora_inicio TIME NOT NULL,
  hora_fim TIME NOT NULL,
  grupo SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  qtd_alunos SMALLINT UNSIGNED NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  CHECK (hora_fim > hora_inicio),
  UNIQUE (reserva_id, data, grupo, hora_inicio),
  INDEX idx_conflito (laboratorio_id, data, hora_inicio, hora_fim),
  FOREIGN KEY (reserva_id) REFERENCES reservas(id) ON DELETE CASCADE,
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id)
);

-- Aprovador: usuário com perfil TECNICO ou COORDENACAO (validado na aplicação)
CREATE TABLE aprovacoes (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_id INT UNSIGNED NOT NULL,
  avaliador_id INT UNSIGNED NOT NULL,
  decisao ENUM('APROVADA','REJEITADA') NOT NULL,
  justificativa TEXT NULL,
  decidido_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reserva_id) REFERENCES reservas(id),
  FOREIGN KEY (avaliador_id) REFERENCES usuarios(id)
);

CREATE TABLE uso_laboratorio (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_bloco_id INT UNSIGNED NOT NULL UNIQUE,
  laboratorio_id INT UNSIGNED NOT NULL,
  iniciado_em DATETIME NOT NULL,
  iniciado_por INT UNSIGNED NOT NULL,
  encerrado_em DATETIME NULL,
  encerrado_por INT UNSIGNED NULL,
  INDEX idx_uso_laboratorio_aberto (laboratorio_id, encerrado_em),
  FOREIGN KEY (reserva_bloco_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
  FOREIGN KEY (laboratorio_id) REFERENCES laboratorios(id),
  FOREIGN KEY (iniciado_por) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (encerrado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE TABLE feedbacks (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  reserva_bloco_id INT UNSIGNED NOT NULL,
  usuario_id INT UNSIGNED NOT NULL,
  nota TINYINT UNSIGNED NOT NULL,
  comentario VARCHAR(500) NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (nota BETWEEN 1 AND 5),
  UNIQUE (reserva_bloco_id, usuario_id),
  FOREIGN KEY (reserva_bloco_id) REFERENCES reserva_blocos(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- Troca de horário entre Docentes (decisão de 24/11/2026). O Docente pede o bloco aprovado de
-- outro professor e, opcionalmente, oferece um bloco aprovado dele no mesmo laboratório (MUTUA).
-- Sem oferta (CESSAO), quem pede informa curso, disciplina, alunos e código da PAP e, se aceita,
-- o bloco passa para uma reserva nova, já aprovada. A troca vale quando o outro professor aceita
-- (sem aval do Técnico) e só enquanto os dois horários estiverem fora da antecedência mínima da
-- área (72 h); depois disso o pedido expira. Data e hora dos blocos ficam copiadas no pedido para
-- o histórico continuar certo depois que a troca troca os horários.
CREATE TABLE solicitacoes_troca (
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

CREATE TABLE ocorrencias (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  bancada_id INT UNSIGNED NOT NULL,
  equipamento_id INT UNSIGNED NULL,
  descricao TEXT NOT NULL,
  registrado_por INT UNSIGNED NOT NULL,                  -- Docente, Técnico ou Coordenação (aluno não reporta)
  status ENUM('ABERTA','EM_ANALISE','RESOLVIDA') NOT NULL DEFAULT 'ABERTA',
  tratado_por INT UNSIGNED NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolvido_em DATETIME NULL,
  FOREIGN KEY (bancada_id) REFERENCES bancadas(id),
  FOREIGN KEY (equipamento_id) REFERENCES equipamentos(id),
  FOREIGN KEY (registrado_por) REFERENCES usuarios(id),
  FOREIGN KEY (tratado_por) REFERENCES usuarios(id)
);

CREATE TABLE notificacoes (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  usuario_id INT UNSIGNED NOT NULL,
  unidade_id INT UNSIGNED NULL,
  tipo VARCHAR(64) NOT NULL,
  titulo VARCHAR(160) NOT NULL,
  mensagem VARCHAR(500) NOT NULL,
  link VARCHAR(255) NULL,
  lida BOOLEAN NOT NULL DEFAULT FALSE,
  lida_em DATETIME NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notificacoes_usuario_unidade (usuario_id, unidade_id, lida, criado_em),
  INDEX idx_notificacoes_criado (criado_em),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE SET NULL
);

-- Usuário inicial da Coordenação para permitir o primeiro login e cadastro dos demais
-- Senha de teste: coordenacao123 (gerada com bcrypt hash)
INSERT INTO usuarios (unidade_id, nome, email, senha_hash, perfil, setor) VALUES
  (1, 'Coordenação Geral', 'coordenacao@serlabs.edu.br', '$2b$10$OxCoMmGcobY1EYQEH5HROudVIhKzqBM4boWlDe4tlOBHqN37CPBOi', 'COORDENACAO', 'Administração Geral');

INSERT INTO usuario_unidades (usuario_id, unidade_id, perfil, area_id, padrao, ativo)
SELECT id, unidade_id, perfil, area_id, TRUE, TRUE
FROM usuarios
WHERE email = 'coordenacao@serlabs.edu.br';

-- Trilha de auditoria e histórico de atividades do sistema (Tarefas #23, #37 e #40)
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  unidade_id INT UNSIGNED NULL,
  usuario_id INT UNSIGNED NULL,
  perfil VARCHAR(20) NULL,
  acao VARCHAR(60) NOT NULL,
  resultado ENUM('SUCESSO','FALHA') NOT NULL DEFAULT 'SUCESSO',
  entidade VARCHAR(60) NOT NULL,
  entidade_id INT UNSIGNED NULL,
  detalhes JSON NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_logs_unidade_data (unidade_id, criado_em),
  INDEX idx_audit_logs_entidade (entidade, entidade_id),
  INDEX idx_audit_logs_usuario (usuario_id, criado_em),
  INDEX idx_audit_logs_acao_data (acao, criado_em),
  INDEX idx_audit_logs_resultado_data (resultado, criado_em),
  INDEX idx_audit_logs_entidade_data (entidade, criado_em),
  INDEX idx_audit_logs_criado_em (criado_em),
  CONSTRAINT fk_audit_logs_unidade FOREIGN KEY (unidade_id) REFERENCES unidades(id) ON DELETE SET NULL,
  CONSTRAINT fk_audit_logs_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB;
