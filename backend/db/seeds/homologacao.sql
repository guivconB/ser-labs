-- Seed de homologação do SERLabs: dados para testar o sistema de ponta a ponta com o backend
-- real. Rode com `npm run db:seed` dentro de backend/ (o comando aplica também o admin-padrao.sql).
--
-- NÃO use em produção: as senhas abaixo são públicas.
--
-- Pode rodar mais de uma vez: nada é duplicado e nada que já existe é sobrescrito
-- (INSERT IGNORE nas tabelas com chave única e NOT EXISTS nas turmas).
--
-- Contas criadas (lista completa, com os outros perfis, no COMO_RODAR.md):
--   docente@serlabs.edu.br    / docente123  (Docente com as turmas abaixo)
--   docente2@serlabs.edu.br   / docente123  (outro Docente, para testar o 403 em reserva alheia)
--   tecnico@serlabs.edu.br    / tecnico123  (Técnico de Saúde)
--   tecnico.ti@serlabs.edu.br / tecnico123  (Técnico de TI)
-- A Coordenação (coordenacao@serlabs.edu.br / coordenacao123) já vem do schema.sql, e o ADMIN
-- (administrador@serlabs.edu.br / admin123) vem do admin-padrao.sql.

-- Instituição e Unidade padrão ----------------------------------------------------------

INSERT IGNORE INTO instituicoes (id, codigo, nome, dominio_email) VALUES
  (1, 'SER', 'Ser Educacional / UNINASSAU', 'serlabs.edu.br');

INSERT IGNORE INTO unidades (id, instituicao_id, codigo, nome, cidade, uf, timezone) VALUES
  (1, 1, 'AJU', 'Unidade Aracaju', 'Aracaju', 'SE', 'America/Maceio');

-- Usuários ------------------------------------------------------------------------------

INSERT IGNORE INTO usuarios (unidade_id, nome, email, senha_hash, matricula, perfil, curso_vinculado)
VALUES
  (1, 'Prof. Diego Santos', 'docente@serlabs.edu.br',
   '$2b$10$vx5LKVmbniSqpeMO1NcEkOnU9MF/NXNNpf84.qP3ss3/Ty1fXO5li', 'HML-DOC-001', 'DOCENTE',
   'Ciência da Computação'),
  (1, 'Profa. Marina Costa', 'docente2@serlabs.edu.br',
   '$2b$10$vx5LKVmbniSqpeMO1NcEkOnU9MF/NXNNpf84.qP3ss3/Ty1fXO5li', 'HML-DOC-002', 'DOCENTE',
   'Enfermagem');

INSERT IGNORE INTO usuarios (unidade_id, nome, email, senha_hash, matricula, perfil, turno, area_id)
SELECT 1, 'Técnico Saúde', 'tecnico@serlabs.edu.br',
  '$2b$10$ToyDlfwHaqJTnA6jiCL8g.A7coxblpKd9QKS4g3liAw4BLSUiwzgu', 'HML-TEC-001', 'TECNICO',
  'NOITE', id
FROM areas WHERE codigo = 'SAUDE';

INSERT IGNORE INTO usuarios (unidade_id, nome, email, senha_hash, matricula, perfil, turno, area_id)
SELECT 1, 'Técnico TI', 'tecnico.ti@serlabs.edu.br',
  '$2b$10$ToyDlfwHaqJTnA6jiCL8g.A7coxblpKd9QKS4g3liAw4BLSUiwzgu', 'HML-TEC-002', 'TECNICO',
  'NOITE', id
FROM areas WHERE codigo = 'TI';

INSERT IGNORE INTO usuario_unidades (usuario_id, unidade_id, perfil, area_id, padrao, ativo)
SELECT id, unidade_id, perfil, area_id, TRUE, ativo
FROM usuarios
WHERE email IN (
  'coordenacao@serlabs.edu.br',
  'docente@serlabs.edu.br',
  'docente2@serlabs.edu.br',
  'tecnico@serlabs.edu.br',
  'tecnico.ti@serlabs.edu.br'
);

-- Laboratórios (os mesmos do mock do front, mais um de TI) ------------------------------

INSERT IGNORE INTO laboratorios (unidade_id, area_id, nome, localizacao, capacidade, descricao)
SELECT 1, a.id, l.nome, l.localizacao, l.capacidade, l.descricao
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
  (unidade_id, docente_id, curso, disciplina, periodo, turma, qtd_alunos, lider, turno, modalidade,
   horario, dias_semana, ativo)
SELECT 1, u.id, t.curso, t.disciplina, t.periodo, t.turma, t.qtd_alunos, t.lider, t.turno,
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
  WHERE existente.docente_id = u.id AND existente.turma = t.turma AND existente.unidade_id = 1
);

-- Equipamentos dos laboratórios ---------------------------------------------------------
-- Alguns por laboratório com status OPERACIONAL e pelo menos um EM_MANUTENCAO.
-- Idempotente: só insere se ainda não existir equipamento com o mesmo nome no mesmo laboratório.

INSERT INTO equipamentos (laboratorio_id, nome, descricao, patrimonio, quantidade, estado)
SELECT l.id, eq.nome, eq.descricao, eq.patrimonio, eq.quantidade, eq.estado
FROM laboratorios l
JOIN (
  SELECT 'Informática LAB 01' AS lab_nome, 'Computadores Dell OptiPlex' AS nome,
    'Estações de trabalho Core i7, 16GB RAM, SSD 512GB' AS descricao, 'PAT-TI01-001' AS patrimonio,
    50 AS quantidade, 'OPERACIONAL' AS estado
  UNION ALL SELECT 'Informática LAB 01', 'Projetor Epson Laser',
    'Projetor teto WUXGA 4500 lumens', 'PAT-TI01-002', 1, 'OPERACIONAL'
  UNION ALL SELECT 'Informática LAB 01', 'Switch Cisco 24 Portas',
    'Switch Gigabit gerenciável para rede local', 'PAT-TI01-003', 1, 'EM_MANUTENCAO'
  UNION ALL SELECT 'Informática LAB 02', 'Computadores Dell Precision',
    'Estações para desenvolvimento e testes com GPU', 'PAT-TI02-001', 40, 'OPERACIONAL'
  UNION ALL SELECT 'Informática LAB 02', 'Nobreak APC 3000VA',
    'Proteção elétrica dos racks e servidores locais', 'PAT-TI02-002', 2, 'OPERACIONAL'
  UNION ALL SELECT 'Informática LAB 02', 'Ar-condicionado Split 24000 BTUs',
    'Climatização da sala de servidores e bancadas', 'PAT-TI02-003', 1, 'EM_MANUTENCAO'
  UNION ALL SELECT 'Anatomia 1', 'Modelos Anatômicos Sintéticos',
    'Peças sintéticas de órgãos torácicos e abdominais', 'PAT-SAU-ANA1-01', 12, 'OPERACIONAL'
  UNION ALL SELECT 'Anatomia 1', 'Mesa Cirúrgica de Dissecação',
    'Mesa em aço inox com calha de escoamento', 'PAT-SAU-ANA1-02', 4, 'OPERACIONAL'
  UNION ALL SELECT 'Anatomia 1', 'Foco Cirúrgico de LED',
    'Iluminação direcionada com braço articulado', 'PAT-SAU-ANA1-03', 1, 'EM_MANUTENCAO'
  UNION ALL SELECT 'Anatomia 2', 'Esqueletos Articulados com Suporte',
    'Esqueletos humanos sintéticos tamanho real', 'PAT-SAU-ANA2-01', 8, 'OPERACIONAL'
  UNION ALL SELECT 'Anatomia 2', 'Lupa Estereoscópica',
    'Lupa com iluminação transmitida e refletida', 'PAT-SAU-ANA2-02', 10, 'OPERACIONAL'
  UNION ALL SELECT 'Enfermagem 1', 'Manequim de Reanimação Adulto',
    'Simulador de RCP com feedback de compressão', 'PAT-SAU-ENF1-01', 5, 'OPERACIONAL'
  UNION ALL SELECT 'Enfermagem 1', 'Cama Hospitalar Elétrica',
    'Cama hospitalar com controle de posição e grades', 'PAT-SAU-ENF1-02', 4, 'OPERACIONAL'
  UNION ALL SELECT 'Enfermagem 1', 'Bomba de Infusão Contínua',
    'Bomba peristáltica programável para medicação', 'PAT-SAU-ENF1-03', 2, 'EM_MANUTENCAO'
  UNION ALL SELECT 'Microbiologia e Parasitologia', 'Microscópio Óptico Binocular',
    'Microscópio com objetivas acromáticas de 4x a 100x', 'PAT-SAU-MIC-01', 20, 'OPERACIONAL'
  UNION ALL SELECT 'Microbiologia e Parasitologia', 'Autoclave Vertical 75L',
    'Esterilização a vapor com controle microprocessado', 'PAT-SAU-MIC-02', 2, 'OPERACIONAL'
  UNION ALL SELECT 'Microbiologia e Parasitologia', 'Estufa Bacteriológica',
    'Incubadora com controle digital de temperatura 37°C', 'PAT-SAU-MIC-03', 1, 'EM_MANUTENCAO'
  UNION ALL SELECT 'Farmacotécnica, Farmacognosia e Bromatologia', 'Balança Analítica de Precisão',
    'Balança 0,0001g com calibração interna automática', 'PAT-SAU-FAR-01', 6, 'OPERACIONAL'
  UNION ALL SELECT 'Farmacotécnica, Farmacognosia e Bromatologia', 'Agitador Magnético com Aquecimento',
    'Agitador magnético com placa cerâmica aquecida', 'PAT-SAU-FAR-02', 8, 'OPERACIONAL'
  UNION ALL SELECT 'Farmacotécnica, Farmacognosia e Bromatologia', 'Capela de Exaustão Química',
    'Exaustão com duto antivapor e vidro temperado', 'PAT-SAU-FAR-03', 1, 'EM_MANUTENCAO'
  UNION ALL SELECT 'Habilidades para Odontologia', 'Manequim Odontológico Pré-Clínico',
    'Cabeça de simulador com arcada dentária articulada', 'PAT-SAU-ODO-01', 25, 'OPERACIONAL'
  UNION ALL SELECT 'Habilidades para Odontologia', 'Compressor Odontológico Silencioso',
    'Compressor isento de óleo para acionamento de peças', 'PAT-SAU-ODO-02', 2, 'OPERACIONAL'
  UNION ALL SELECT 'Habilidades para Odontologia', 'Fotopolimerizador LED',
    'Aparelho de fotopolimerização sem fio para resinas', 'PAT-SAU-ODO-03', 2, 'EM_MANUTENCAO'
) eq ON eq.lab_nome = l.nome AND l.unidade_id = 1
WHERE NOT EXISTS (
  SELECT 1 FROM equipamentos e
  WHERE e.laboratorio_id = l.id AND e.nome = eq.nome
);
