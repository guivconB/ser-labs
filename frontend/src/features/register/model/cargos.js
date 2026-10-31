// "value" segue os mesmos valores do ENUM usuarios.perfil do banco (e de PERFIS no backend).
// COORDENACAO fica de fora: o auto-cadastro público não pode criar esse perfil (escalação de
// privilégio). Ele nasce no seed e é criado pela Coordenação via POST /api/users.
export const CARGOS = [
  { value: 'DOCENTE', label: 'Docente' },
  { value: 'TECNICO', label: 'Técnico' },
];
