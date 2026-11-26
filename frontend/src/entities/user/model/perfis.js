// Mesmos valores do ENUM usuarios.perfil do banco. O aluno não usa o sistema.
export const PERFIS = Object.freeze({
  DOCENTE: 'DOCENTE',
  TECNICO: 'TECNICO',
  COORDENACAO: 'COORDENACAO',
  ADMIN: 'ADMIN',
});

// Perfis que podem ser criados, filtrados e vinculados pela interface
export const PERFIS_GERENCIAVEIS = Object.freeze([
  PERFIS.DOCENTE,
  PERFIS.TECNICO,
  PERFIS.COORDENACAO,
]);

export const PERFIL_LABEL = Object.freeze({
  [PERFIS.DOCENTE]: 'Docente',
  [PERFIS.TECNICO]: 'Técnico de Laboratório',
  [PERFIS.COORDENACAO]: 'Coordenação',
  [PERFIS.ADMIN]: 'Administrador',
});
