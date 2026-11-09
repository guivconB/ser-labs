// Dados de exemplo no formato da tabela "areas".
// Regras reais da tabela e da rota GET /api/areas.
export const MOCK_AREAS = [
  {
    id: 1,
    codigo: 'SAUDE',
    nome: 'Saúde',
    antecedencia_min_horas: 72,
    antecedencia_max_dias: 15,
    lotacao_padrao: 35,
    duracao_bloco_min: 50,
    buffer_min: 5,
    max_datas_por_reserva: 10,
  },
  {
    id: 2,
    codigo: 'TI',
    nome: 'Tecnologia da Informação',
    antecedencia_min_horas: 72,
    antecedencia_max_dias: null,
    lotacao_padrao: null,
    duracao_bloco_min: null,
    buffer_min: 5,
    max_datas_por_reserva: 10,
  },
];
