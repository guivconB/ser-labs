import { render, screen } from '@testing-library/react';
import { filtrarPorArea } from '../model/areas.js';
import { LabStatusCard } from './LabStatusCard.jsx';
import { LaboratorioCard } from './LaboratorioCard.jsx';

const BASE = {
  id: 1,
  area_codigo: 'TI',
  nome: 'Informática LAB 01',
  localizacao: 'Sala 701 · 7º andar',
  capacidade: 50,
  descricao: null,
  ativo: true,
};

describe('LabStatusCard', () => {
  it('em aula: mostra disciplina, docente e horário', () => {
    render(
      <LabStatusCard
        laboratorio={{
          ...BASE,
          status: {
            situacao: 'EM_AULA',
            docente: 'Prof. Diego',
            disciplina: 'Banco de Dados',
            hora_inicio: '18:30',
            hora_fim: '20:10',
          },
        }}
      />,
    );

    expect(screen.getByText('Em aula')).toBeInTheDocument();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('Prof. Diego')).toBeInTheDocument();
    expect(screen.getByText('18:30 – 20:10')).toBeInTheDocument();
  });

  it('livre: mostra a próxima reserva ou avisa que não há nenhuma', () => {
    const { rerender } = render(
      <LabStatusCard
        laboratorio={{ ...BASE, status: { situacao: 'LIVRE', proxima_reserva: '19:30' } }}
      />,
    );
    expect(screen.getByText('Livre')).toBeInTheDocument();
    expect(screen.getByText('Próxima reserva às 19:30')).toBeInTheDocument();

    rerender(
      <LabStatusCard
        laboratorio={{ ...BASE, status: { situacao: 'LIVRE', proxima_reserva: null } }}
      />,
    );
    expect(screen.getByText('Sem reservas para hoje')).toBeInTheDocument();
  });

  it('em manutenção: avisa que está indisponível', () => {
    render(<LabStatusCard laboratorio={{ ...BASE, status: { situacao: 'EM_MANUTENCAO' } }} />);

    expect(screen.getByText('Em manutenção')).toBeInTheDocument();
    expect(screen.getByText('Indisponível para reservas')).toBeInTheDocument();
  });
});

describe('LaboratorioCard', () => {
  it('mostra local, capacidade e a descrição (ou o aviso de que não há)', () => {
    const { rerender } = render(<LaboratorioCard laboratorio={BASE} />);
    expect(screen.getByText('Sala 701 · 7º andar')).toBeInTheDocument();
    expect(screen.getByText('50 alunos')).toBeInTheDocument();
    expect(screen.getByText('Sem descrição cadastrada.')).toBeInTheDocument();

    rerender(<LaboratorioCard laboratorio={{ ...BASE, descricao: 'Foco em computadores' }} />);
    expect(screen.getByText('Foco em computadores')).toBeInTheDocument();
  });

  it('avisa quando o laboratório não tem local cadastrado', () => {
    render(<LaboratorioCard laboratorio={{ ...BASE, localizacao: null }} />);
    expect(screen.getByText('Não informado')).toBeInTheDocument();
  });

  it('marca o laboratório inativo', () => {
    render(<LaboratorioCard laboratorio={{ ...BASE, ativo: false }} />);
    expect(screen.getByText('Inativo')).toBeInTheDocument();
  });
});

describe('filtrarPorArea', () => {
  const labs = [
    { id: 1, area_codigo: 'TI' },
    { id: 2, area_codigo: 'SAUDE' },
  ];

  it('devolve todos quando o filtro é "TODAS"', () => {
    expect(filtrarPorArea(labs, 'TODAS')).toHaveLength(2);
  });

  it('devolve só os da área escolhida', () => {
    expect(filtrarPorArea(labs, 'SAUDE')).toEqual([{ id: 2, area_codigo: 'SAUDE' }]);
  });
});
