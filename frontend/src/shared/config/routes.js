// Endereços das telas do app, num lugar só. Quem precisar de um caminho importa daqui.
export const ROUTES = Object.freeze({
  INTRO: '/',
  LOGIN: '/login',
  // Login depois de a sessão ser encerrada pelo backend (token expirado ou conta inativada)
  LOGIN_SESSAO_EXPIRADA: '/login?expirado=true',
  ESQUECI_SENHA: '/esqueci-senha',
  REGISTRAR: '/registrar',
  // Primeiro acesso: obrigatório enquanto a senha for a temporária
  TROCAR_SENHA: '/trocar-senha',
  PAINEL: '/painel',
  PAINEL_DOCENTE: '/painel/docente',
  PAINEL_TECNICO: '/painel/tecnico',
  // Dashboard de um laboratório (só Técnico e Coordenação)
  DASHBOARD_LABORATORIO: '/painel/tecnico/laboratorios/:id',
});

export function getDashboardLaboratorioPath(id) {
  return ROUTES.DASHBOARD_LABORATORIO.replace(':id', String(id));
}
