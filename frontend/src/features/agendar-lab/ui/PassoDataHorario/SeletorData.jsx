import { useCallback, useMemo, useState } from 'react';
import { calcularDataLimite, diaPermitido } from '@/entities/reserva';
import { Calendar } from '@/shared/ui/Calendar';
import './PassoDataHorario.css';

const DIAS_SEMANA_MAP = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];

function obterAnoMes(date) {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}

export function SeletorData({ rascunho, onChange, dispatch, agora = new Date() }) {
  const area = rascunho?.area;
  const turma = rascunho?.turma;

  const [mesVisivel, setMesVisivel] = useState(() => obterAnoMes(agora));
  const [mostrarLegenda, setMostrarLegenda] = useState(false);

  const maxDias =
    area?.antecedencia_max_dias != null ? Number(area.antecedencia_max_dias) : area ? null : 15;
  const dataLimiteISO = useMemo(() => calcularDataLimite(agora, maxDias), [agora, maxDias]);

  const minMonth = useMemo(() => obterAnoMes(agora), [agora]);
  const maxMonth = useMemo(() => {
    if (!dataLimiteISO) return undefined;
    const [ano, mes] = dataLimiteISO.split('-');
    return `${ano}-${mes}`;
  }, [dataLimiteISO]);

  const handleSelectData = (novaData) => {
    if (!novaData) return;
    onChange?.({ data: novaData });
    dispatch?.({ type: 'DEFINIR_DATA', data: novaData, payload: novaData });
  };

  const isDayDisabled = useCallback(
    (dataISO) => {
      const res = diaPermitido(dataISO, area, agora);
      return !res.permitido;
    },
    [area, agora],
  );

  const temDiasRegulares = Boolean(turma?.dias_semana?.length);

  const renderDay = useCallback(
    (dataISO) => {
      let ehDiaTurma = false;
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dataISO);
      if (match && turma?.dias_semana) {
        const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        const codDia = DIAS_SEMANA_MAP[dt.getDay()];
        ehDiaTurma = turma.dias_semana.includes(codDia);
      }

      if (!ehDiaTurma) return null;

      return (
        <div className="seletor-data__day-cell">
          <span
            className="seletor-data__turma-indicator"
            title="Dia de aula regular da turma"
            aria-label="Dia de aula da turma"
          />
        </div>
      );
    },
    [turma],
  );

  return (
    <div className="seletor-data">
      <div className="seletor-data__header">
        <label className="seletor-data__label">Escolha a data no calendário</label>
        {temDiasRegulares && (
          <button
            type="button"
            className="seletor-data__info-btn"
            aria-expanded={mostrarLegenda}
            onClick={() => setMostrarLegenda((prev) => !prev)}
          >
            <span aria-hidden="true">ⓘ</span> Legenda
          </button>
        )}
      </div>

      {temDiasRegulares && mostrarLegenda && (
        <div className="seletor-data__legend-popover" role="region" aria-label="Legenda">
          <div className="seletor-data__legend-item">
            <span className="seletor-data__legend-badge" />
            <span>Dia de aula regular</span>
          </div>
        </div>
      )}

      <div className="seletor-data__calendar-wrap">
        <Calendar
          mode="single"
          value={rascunho?.data || null}
          onChange={handleSelectData}
          month={mesVisivel}
          onMonthChange={setMesVisivel}
          minMonth={minMonth}
          maxMonth={maxMonth}
          isDayDisabled={isDayDisabled}
          renderDay={renderDay}
          ariaLabel="Calendário de disponibilidade"
        />
      </div>
    </div>
  );
}
