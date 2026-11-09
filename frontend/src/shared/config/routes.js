// Endereços das telas do app, num lugar só. Quem precisar de um caminho importa daqui.
export const ROUTES = Object.freeze({
  INTRO: '/',
  LOGIN: '/login',
  ESQUECI_SENHA: '/esqueci-senha',
  REGISTRAR: '/registrar',
  PAINEL: '/painel',
  PAINEL_DOCENTE: '/painel/docente',
  PAINEL_TECNICO: '/painel/tecnico',
  // Dashboard de um laboratório (só Técnico e Coordenação)
  DASHBOARD_LABORATORIO: '/painel/tecnico/laboratorios/:id',
});

export function getDashboardLaboratorioPath(id) {
  return ROUTES.DASHBOARD_LABORATORIO.replace(':id', String(id));
}
