export {
  LABORATORIOS_ENDPOINT,
  atualizarEquipamento,
  atualizarLaboratorio,
  criarEquipamento,
  criarLaboratorio,
  desativarLaboratorio,
  getDashboardLaboratorio,
  getEquipamentosLaboratorio,
  getLaboratorio,
  getLaboratorios,
  getStatusAoVivo,
  reativarLaboratorio,
  removerEquipamento,
  removerFotoLaboratorio,
  uploadFotoLaboratorio,
} from './api/laboratorioApi.js';
export {
  AREA_LABEL,
  FILTROS_DE_AREA,
  FILTRO_TODAS_AS_AREAS,
  filtrarPorArea,
} from './model/areas.js';
export {
  LIMITES_LABORATORIO,
  MENSAGEM_NOME_DUPLICADO,
  interpretarErroDoBackend,
  validarLaboratorio,
} from './model/validacao.js';
export { LabStatusCard } from './ui/LabStatusCard.jsx';
export { LaboratorioCard } from './ui/LaboratorioCard.jsx';
