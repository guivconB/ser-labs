// Mesmos valores do ENUM usuarios.perfil do banco. O aluno não usa o sistema.
export const PERFIS = Object.freeze({
  DOCENTE: 'DOCENTE',
  TECNICO: 'TECNICO',
  COORDENACAO: 'COORDENACAO',
});

export const PERFIL_LABEL = Object.freeze({
  [PERFIS.DOCENTE]: 'Docente',
  [PERFIS.TECNICO]: 'Técnico de Laboratório',
  [PERFIS.COORDENACAO]: 'Coordenação',
});
