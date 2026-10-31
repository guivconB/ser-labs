import { PERFIL_LABEL, PERFIS } from '@/entities/user';

// Opções do select "Cargo", a partir dos perfis do sistema (fonte única em entities/user).
// COORDENACAO fica de fora: o auto-cadastro público não pode criar esse perfil (escalação de
// privilégio). Ele nasce no seed e é criado pela Coordenação via POST /api/users.
const PERFIS_DO_AUTO_CADASTRO = [PERFIS.DOCENTE, PERFIS.TECNICO];

export const CARGOS = PERFIS_DO_AUTO_CADASTRO.map((perfil) => ({
  value: perfil,
  label: PERFIL_LABEL[perfil],
}));
