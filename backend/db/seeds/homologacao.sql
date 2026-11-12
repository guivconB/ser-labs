-- Seed de homologação do SERLabs: dados para testar o sistema de ponta a ponta no modo real
-- (frontend com `npm run dev:real`). Rode com `npm run db:seed` dentro de backend/.
--
-- NÃO use em produção: as senhas abaixo são públicas.
--
-- Pode rodar mais de uma vez: nada é duplicado e nada que já existe é sobrescrito
-- (INSERT IGNORE nas tabelas com chave única e NOT EXISTS nas turmas).
--
-- Contas criadas (as mesmas do modo mock, para os dois modos terem o mesmo login):
--   docente@serlabs.edu.br    / docente123  (Docente com as turmas abaixo)
--   docente2@serlabs.edu.br   / docente123  (outro Docente, para testar o 403 em reserva alheia)
--   tecnico@serlabs.edu.br    / tecnico123  (Técnico de Saúde)
--   tecnico.ti@serlabs.edu.br / tecnico123  (Técnico de TI)
-- A Coordenação (coordenacao@serlabs.edu.br / coordenacao123) já vem do schema.sql.

-- Usuários ------------------------------------------------------------------------------

INSERT IGNORE INTO usuarios (nome, email, senha_hash, matricula, perfil, curso_vinculado)
VALUES
  ('Prof. Diego Santos', 'docente@serlabs.edu.br',
   '$2b$10$vx5LKVmbniSqpeMO1NcEkOnU9MF/NXNNpf84.qP3ss3/Ty1fXO5li', 'HML-DOC-001', 'DOCENTE',
   'Ciência da Computação'),
  ('Profa. Marina Costa', 'docente2@serlabs.edu.br',
   '$2b$10$vx5LKVmbniSqpeMO1NcEkOnU9MF/NXNNpf84.qP3ss3/Ty1fXO5li', 'HML-DOC-002', 'DOCENTE',
   'Enfermagem');

INSERT IGNORE INTO usuarios (nome, email, senha_hash, matricula, perfil, turno, area_id)
SELECT 'Técnico Saúde', 'tecnico@serlabs.edu.br',
  '$2b$10$ToyDlfwHaqJTnA6jiCL8g.A7coxblpKd9QKS4g3liAw4BLSUiwzgu', 'HML-TEC-001', 'TECNICO',
  'NOITE', id
FROM areas WHERE codigo = 'SAUDE';

INSERT IGNORE INTO usuarios (nome, email, senha_hash, matricula, perfil, turno, area_id)
SELECT 'Técnico TI', 'tecnico.ti@serlabs.edu.br',
  '$2b$10$ToyDlfwHaqJTnA6jiCL8g.A7coxblpKd9QKS4g3liAw4BLSUiwzgu', 'HML-TEC-002', 'TECNICO',
  'NOITE', id
FROM areas WHERE codigo = 'TI';

-- Laboratórios (os mesmos do mock do front, mais um de TI) ------------------------------

INSERT IGNORE INTO laboratorios (area_id, nome, localizacao, capacidade, descricao)
SELECT a.id, l.nome, l.localizacao, l.capacidade, l.descricao
FROM areas a
JOIN (
  SELECT 'TI' AS area, 'Informática LAB 01' AS nome, 'Sala 701 · 7º andar' AS localizacao,
    50 AS capacidade,
    'Laboratório de tecnologia com foco em atividades práticas em computadores.' AS descricao
  UNION ALL SELECT 'TI', 'Informática LAB 02', 'Sala 703 · 7º andar', 40,
    'Laboratório de redes e programação com 40 estações.'
  UNION ALL SELECT 'SAUDE', 'Anatomia 1', 'Sala 701 · 7º andar', 35,
    'Laboratório dedicado ao estudo de anatomia humana com peças e modelos anatômicos.'
  UNION ALL SELECT 'SAUDE', 'Anatomia 2', 'Sala 702 · 7º andar', 35,
    'Laboratório com foco em peças anatômicas sintéticas e dissecação simulada.'
  UNION ALL SELECT 'SAUDE', 'Enfermagem 1', 'Sala 501 · 5º andar', 35,
    'Laboratório de simulação clínica com manequins e leitos.'
  UNION ALL SELECT 'SAUDE', 'Microbiologia e Parasitologia', 'Sala 503 · 5º andar', 35,
    'Laboratório com microscópios, estufas e capela de fluxo laminar.'
  UNION ALL SELECT 'SAUDE', 'Farmacotécnica, Farmacognosia e Bromatologia', 'Sala 601 · 6º andar', 35,
    'Laboratório para manipulação de formas farmacêuticas e controle de qualidade.'
  UNION ALL SELECT 'SAUDE', 'Habilidades para Odontologia', 'Sala 602 · 6º andar', 35,
    'Espaço de treino pré-clínico com manequins odontológicos e compressores.'
) l ON l.area = a.codigo;

-- Turmas -------------------------------------------------------------------------------
-- horario no formato 'HH:MM-HH:MM' e dias_semana separados por vírgula ('TER,QUI').
-- As quantidades cobrem os casos de fracionamento de Saúde (lotação 35):
-- 30 e 35 (1 grupo), 36 (35 + 1), 70 (2 grupos) e 71 (3 grupos). TI não fraciona.

INSERT INTO turmas
  (docente_id, curso, disciplina, periodo, turma, qtd_alunos, lider, turno, modalidade,
   horario, dias_semana, ativo)
SELECT u.id, t.curso, t.disciplina, t.periodo, t.turma, t.qtd_alunos, t.lider, t.turno,
  'PRESENCIAL', t.horario, t.dias_semana, t.ativo
FROM usuarios u
JOIN (
  SELECT 'docente@serlabs.edu.br' AS email, 'Farmácia' AS curso, 'Farmacotécnica' AS disciplina,
    '6º' AS periodo, 'FAR060NNA' AS turma, 30 AS qtd_alunos, 'Ana Paula Souza' AS lider,
    'NOITE' AS turno, '18:30-20:10' AS horario, 'SEG' AS dias_semana, TRUE AS ativo
  UNION ALL SELECT 'docente@serlabs.edu.br', 'Enfermagem', 'Semiologia e Semiotécnica', '3º',
    'ENF030TNA', 35, 'Mariana Santos', 'TARDE', '13:00-15:40', 'SEX', TRUE
  UNION ALL SELECT 'docente@serlabs.edu.br', 'Fisioterapia', 'Cinesioterapia', '4º',
    'FIS040MNA', 36, 'Lucas Fernandes', 'MANHA', '08:00-10:30', 'TER,QUI', TRUE
  UNION ALL SELECT 'docente@serlabs.edu.br', 'Ciência da Computação', 'Banco de Dados', '4º',
    'CC040NNA', 45, 'Carlos Eduardo Silva', 'NOITE', '18:30-20:10', 'QUA', TRUE
  UNION ALL SELECT 'docente@serlabs.edu.br', 'Biomedicina', 'Anatomia Humana', '2º',
    'BIO020MNA', 70, 'Beatriz Lima', 'MANHA', '07:30-10:15', 'TER,QUI', TRUE
  UNION ALL SELECT 'docente@serlabs.edu.br', 'Medicina Veterinária', 'Patologia Clínica', '5º',
    'VET050TNA', 71, 'Rafael Costa', 'TARDE', '13:30-16:00', 'SEG,QUA', TRUE
  UNION ALL SELECT 'docente@serlabs.edu.br', 'Farmácia', 'Bromatologia', '7º',
    'FAR070INA', 28, 'Camila Duarte', 'NOITE', '18:30-20:10', 'QUI', FALSE
  UNION ALL SELECT 'docente2@serlabs.edu.br', 'Enfermagem', 'Fundamentos de Enfermagem', '2º',
    'ENF020MNA', 32, 'João Pedro Alves', 'MANHA', '07:30-09:10', 'SEG', TRUE
  UNION ALL SELECT 'docente2@serlabs.edu.br', 'Sistemas de Informação', 'Redes de Computadores',
    '5º', 'SI050NNA', 38, 'Larissa Melo', 'NOITE', '18:30-21:00', 'TER', TRUE
) t ON t.email = u.email
WHERE NOT EXISTS (
  SELECT 1 FROM turmas existente
  WHERE existente.docente_id = u.id AND existente.turma = t.turma
);
