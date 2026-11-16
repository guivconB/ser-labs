import {
  FILTRO_TODOS,
  agruparPorDia,
  filtrarItens,
  itensDeDisponibilidade,
  itensDeMinhasReservas,
  itensDeReservas,
  marcadoresPorDia,
  mesclarDisponibilidades,
  turnoDaHora,
} from './agenda.js';

describe('turnoDaHora', () => {
  it('separa manhã, tarde e noite pelo horário de início', () => {
    expect(turnoDaHora('07:30')).toBe('MANHA');
    expect(turnoDaHora('12:40')).toBe('MANHA');
    expect(turnoDaHora('13:00')).toBe('TARDE');
    expect(turnoDaHora('18:29')).toBe('TARDE');
    expect(turnoDaHora('18:30')).toBe('NOITE');
    expect(turnoDaHora('21:00')).toBe('NOITE');
  });

  it('aceita horário com segundos', () => {
    expect(turnoDaHora('19:00:00')).toBe('NOITE');
  });
});

describe('itensDeReservas', () => {
  const reserva = {
    id: 7,
    codigo: 'TI-2026-00007',
    status: 'APROVADA',
    docente_id: 2,
    docente_nome: 'Profa. Marina',
    disciplina: 'Redes',
    curso: 'Sistemas',
    laboratorio: { id: 1, nome: 'Informática LAB 01', area_codigo: 'TI' },
    area_codigo: 'TI',
    horarios: [
      { bloco_id: 70, data: '2026-11-20', hora_inicio: '18:30', hora_fim: '19:20', grupo: 1 },
      { bloco_id: 71, data: '2026-11-21', hora_inicio: '19:25', hora_fim: '20:15', grupo: 2 },
    ],
  };

  it('vira uma linha por bloco, com os dados da reserva', () => {
    const itens = itensDeReservas([reserva]);

    expect(itens).toHaveLength(2);
    expect(itens[0]).toMatchObject({
      reserva_id: 7,
      bloco_id: 70,
      data: '2026-11-20',
      hora_inicio: '18:30',
      laboratorio_id: 1,
      laboratorio_nome: 'Informática LAB 01',
      area: 'TI',
      docente_nome: 'Profa. Marina',
      status: 'APROVADA',
    });
    expect(itens[0].chave).not.toBe(itens[1].chave);
  });

  it('usa a data e o horário da própria reserva quando não há blocos', () => {
    const [item] = itensDeReservas([
      { ...reserva, horarios: [], data: '2026-12-01', hora_inicio: '08:00', hora_fim: '09:00' },
    ]);

    expect(item).toMatchObject({ data: '2026-12-01', hora_inicio: '08:00', bloco_id: null });
  });

  it('devolve lista vazia para entrada inválida', () => {
    expect(itensDeReservas(null)).toEqual([]);
    expect(itensDeReservas(undefined)).toEqual([]);
  });
});

describe('itensDeMinhasReservas e itensDeDisponibilidade', () => {
  it('lê as linhas de /mine, que já são um bloco cada', () => {
    const [item] = itensDeMinhasReservas([
      {
        id: 3,
        bloco_id: 30,
        data: '2026-11-12T00:00:00.000Z',
        hora_inicio: '13:00',
        hora_fim: '14:40',
        status: 'PENDENTE',
        laboratorio: { id: 2, nome: 'Anatomia 1', area_codigo: 'SAUDE' },
        disciplina: 'Anatomia',
        curso: 'Enfermagem',
      },
    ]);

    expect(item).toMatchObject({
      reserva_id: 3,
      bloco_id: 30,
      data: '2026-11-12',
      laboratorio_nome: 'Anatomia 1',
      area: 'SAUDE',
    });
  });

  it('lê os blocos da disponibilidade com o laboratório consultado', () => {
    const [item] = itensDeDisponibilidade(
      [
        {
          id: 90,
          reserva_id: 9,
          data: '2026-11-12',
          hora_inicio: '08:00',
          hora_fim: '09:40',
          status: 'APROVADA',
          docente_nome: 'Prof. Rafael',
          disciplina: 'BD',
        },
      ],
      { id: 1, nome: 'Informática LAB 01', area_codigo: 'TI' },
    );

    expect(item).toMatchObject({
      reserva_id: 9,
      laboratorio_id: 1,
      laboratorio_nome: 'Informática LAB 01',
      docente_nome: 'Prof. Rafael',
    });
  });
});

describe('filtrarItens', () => {
  const itens = [
    { chave: 'a', status: 'APROVADA', laboratorio_id: 1, area: 'TI' },
    { chave: 'b', status: 'PENDENTE', laboratorio_id: 2, area: 'SAUDE' },
    { chave: 'c', status: 'REJEITADA', laboratorio_id: 1, area: 'TI' },
    { chave: 'd', status: 'CANCELADA', laboratorio_id: 2, area: 'SAUDE' },
  ];

  it('só mantém reservas que ocupam o laboratório (pendente e aprovada)', () => {
    expect(filtrarItens(itens).map((i) => i.chave)).toEqual(['a', 'b']);
  });

  it('filtra por laboratório e por área', () => {
    expect(filtrarItens(itens, { laboratorioId: '2' }).map((i) => i.chave)).toEqual(['b']);
    expect(filtrarItens(itens, { area: 'TI' }).map((i) => i.chave)).toEqual(['a']);
    expect(filtrarItens(itens, { laboratorioId: FILTRO_TODOS, area: FILTRO_TODOS })).toHaveLength(
      2,
    );
  });
});

describe('agruparPorDia e marcadoresPorDia', () => {
  const itens = [
    { chave: 'a', data: '2026-11-12', hora_inicio: '19:00', laboratorio_nome: 'B' },
    { chave: 'b', data: '2026-11-12', hora_inicio: '08:00', laboratorio_nome: 'A' },
    { chave: 'c', data: '2026-11-13', hora_inicio: '14:00', laboratorio_nome: 'A' },
  ];

  it('agrupa por dia em ordem de horário', () => {
    const mapa = agruparPorDia(itens);

    expect(mapa.get('2026-11-12').map((i) => i.chave)).toEqual(['b', 'a']);
    expect(mapa.get('2026-11-13').map((i) => i.chave)).toEqual(['c']);
    expect(mapa.has('2026-11-14')).toBe(false);
  });

  it('marca os turnos com reserva e conta as reservas do dia', () => {
    const marcadores = marcadoresPorDia(agruparPorDia(itens));

    expect(marcadores.get('2026-11-12')).toEqual({
      quantidade: 2,
      turnos: { MANHA: 'OCUPADO', TARDE: 'LIVRE', NOITE: 'OCUPADO' },
    });
    expect(marcadores.get('2026-11-13').turnos.TARDE).toBe('OCUPADO');
  });
});

describe('mesclarDisponibilidades', () => {
  it('junta os laboratórios pegando a pior situação de cada turno', () => {
    const marcadores = mesclarDisponibilidades([
      [{ data: '2026-11-12', turnos: { MANHA: 'LIVRE', TARDE: 'QUASE_OCUPADO', NOITE: 'LIVRE' } }],
      [{ data: '2026-11-12', turnos: { MANHA: 'OCUPADO', TARDE: 'LIVRE', NOITE: 'LIVRE' } }],
    ]);

    expect(marcadores.get('2026-11-12').turnos).toEqual({
      MANHA: 'OCUPADO',
      TARDE: 'QUASE_OCUPADO',
      NOITE: 'LIVRE',
    });
  });

  it('não marca dia em que tudo está livre', () => {
    const marcadores = mesclarDisponibilidades([
      [{ data: '2026-11-12', turnos: { MANHA: 'LIVRE', TARDE: 'LIVRE', NOITE: 'LIVRE' } }],
    ]);

    expect(marcadores.size).toBe(0);
  });
});
