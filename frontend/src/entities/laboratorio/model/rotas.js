// Rota do dashboard de um laboratório (só Técnico e Coordenação)
export const DASHBOARD_LABORATORIO_ROUTE = '/painel/tecnico/laboratorios/:id';

export function getDashboardLaboratorioPath(id) {
  return `/painel/tecnico/laboratorios/${id}`;
}
