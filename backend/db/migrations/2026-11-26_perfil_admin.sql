-- Migration: adiciona o perfil ADMIN oculto aos ENUMs de usuarios e usuario_unidades (Tarefa #25)
ALTER TABLE usuarios
  MODIFY COLUMN perfil ENUM('DOCENTE','TECNICO','COORDENACAO','ADMIN') NOT NULL;

ALTER TABLE usuario_unidades
  MODIFY COLUMN perfil ENUM('DOCENTE','TECNICO','COORDENACAO','ADMIN') NOT NULL;
