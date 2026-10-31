import { PERFIL_LABEL, PERFIS } from '@/entities/user';

// Opções do select "Cargo": os mesmos perfis do sistema (fonte única em entities/user).
export const CARGOS = Object.values(PERFIS).map((perfil) => ({
  value: perfil,
  label: PERFIL_LABEL[perfil],
}));
