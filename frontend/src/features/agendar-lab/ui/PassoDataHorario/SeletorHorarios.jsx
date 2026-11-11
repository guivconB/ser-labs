import { useMemo } from 'react';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TimeRangePicker } from '@/shared/ui/TimeRangePicker';
import { opcoesDoGrupo, sugerirSequencia } from '../../model/horarios.js';
import { formatarDataPorExtenso } from '../formatarData.js';
import './PassoDataHorario.css';

const OPCOES_TURNO = [
  { value: 'MANHA', label: 'Manhã' },
  { value: 'TARDE', label: 'Tarde' },
  { value: 'NOITE', label: 'Noite' },
];

export function SeletorHorarios({ rascunho, onChange, dispatch, ocupados = [], erros = {} }) {
  const data = rascunho?.data;
  const area = rascunho?.area;
  const turnoPadrao = rascunho?.turma?.turno || 'TARDE';
  const grupos = rascunho?.grupos || [];

  const dataFormatada = useMemo(() => {
    return formatarDataPorExtenso(data);
  }, [data]);

  const handleMudarTurno = (index, novoTurno) => {
    const novos = grupos.map((g, i) => {
      if (i !== index) return g;
      return {
        ...g,
        turno: novoTurno,
        hora_inicio: null,
        hora_fim: null,
        manual: false,
      };
    });

    onChange?.({ grupos: novos });
    dispatch?.({ type: 'DEFINIR_GRUPOS', grupos: novos });
  };

  const handleMudarHorario = (index, inicio, fim) => {
    const editado = {
      ...grupos[index],
      hora_inicio: inicio,
      hora_fim: fim,
      manual: index > 0, // Se editou grupo 2 em diante diretamente, marca manual
    };

    let novos = [...grupos];
    novos[index] = editado;

    // Se alterou o grupo 1, roda sugerirSequencia nos seguintes que não forem manuais
    if (index === 0 && novos.length > 1) {
      novos = sugerirSequencia(novos, area, editado.turno || turnoPadrao, ocupados);
    }

    onChange?.({ grupos: novos });
    dispatch?.({ type: 'DEFINIR_GRUPOS', grupos: novos });
  };

  if (!data) {
    return (
      <div className="seletor-horarios seletor-horarios--empty">
        <p className="seletor-horarios__empty-text">
          Selecione uma data no calendário para habilitar a definição dos horários.
        </p>
      </div>
    );
  }

  return (
    <div className="seletor-horarios">
      <header className="seletor-horarios__header">
        <h4 className="seletor-horarios__title">Horários para {dataFormatada}</h4>
        <p className="seletor-horarios__subtitle">
          Defina o turno e o intervalo de início e término para cada grupo.
        </p>
      </header>

      <div className="seletor-horarios__groups">
        {grupos.map((g, index) => {
          const numGrupo = g.grupo ?? index + 1;
          const turnoAtual = g.turno || turnoPadrao;
          const horariosTurno = opcoesDoGrupo(area, ocupados, grupos, g, turnoAtual);
          const isSugerido = !g.manual && Boolean(g.hora_inicio && g.hora_fim);
          const erroGrupo =
            erros?.[`grupos[${index}]`] || (index === 0 ? erros?.grupos : undefined);

          return (
            <div key={numGrupo} className="seletor-horarios__card">
              <div className="seletor-horarios__card-header">
                <div className="seletor-horarios__group-info">
                  <span className="seletor-horarios__group-name">
                    Grupo {numGrupo} · {g.qtd_alunos} alunos
                  </span>
                  {isSugerido && (
                    <span
                      className="seletor-horarios__badge-sugerido"
                      title="Horário calculado automaticamente"
                    >
                      Sugerido
                    </span>
                  )}
                </div>

                <div className="seletor-horarios__shift-control">
                  <SegmentedControl
                    ariaLabel={`Turno do Grupo ${numGrupo}`}
                    options={OPCOES_TURNO}
                    value={turnoAtual}
                    onChange={(novoTurno) => handleMudarTurno(index, novoTurno)}
                  />
                </div>
              </div>

              <div className="seletor-horarios__picker-wrap">
                <TimeRangePicker
                  id={`time-picker-grupo-${numGrupo}`}
                  label={`Horário do Grupo ${numGrupo}`}
                  value={
                    g.hora_inicio && g.hora_fim ? { inicio: g.hora_inicio, fim: g.hora_fim } : null
                  }
                  onChange={({ inicio, fim }) => handleMudarHorario(index, inicio, fim)}
                  horarios={horariosTurno}
                  error={erroGrupo}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
