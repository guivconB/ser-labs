import { useEffect, useState } from 'react';
import { getDisponibilidadeDia } from '@/entities/reserva';
import { SeletorData } from './SeletorData.jsx';
import { SeletorHorarios } from './SeletorHorarios.jsx';
import { TimelineDia } from './TimelineDia.jsx';
import './PassoDataHorario.css';

export function PassoDataHorario({ rascunho, onChange, dispatch, erros = {}, agora = new Date() }) {
  const labId = rascunho?.laboratorio?.id;
  const data = rascunho?.data;
  const [ocupados, setOcupados] = useState([]);

  useEffect(() => {
    if (!labId || !data) {
      return undefined;
    }
    let ativo = true;
    getDisponibilidadeDia(labId, data)
      .then((dataResp) => {
        if (!ativo) return;
        setOcupados(Array.isArray(dataResp) ? dataResp : []);
      })
      .catch(() => {
        if (!ativo) return;
        setOcupados([]);
      });

    return () => {
      ativo = false;
    };
  }, [labId, data]);

  return (
    <div className="passo-data-horario">
      {erros?.data && (
        <div className="agendar-lab-modal__validation-alert" role="alert">
          {erros.data}
        </div>
      )}

      {erros?.grupos && (
        <div className="agendar-lab-modal__validation-alert" role="alert">
          {erros.grupos}
        </div>
      )}

      <div className="passo-data-horario__split">
        {/* Lado Esquerdo: Calendário */}
        <SeletorData rascunho={rascunho} onChange={onChange} dispatch={dispatch} agora={agora} />

        {/* Lado Direito: Horários dos Grupos */}
        <SeletorHorarios
          rascunho={rascunho}
          onChange={onChange}
          dispatch={dispatch}
          ocupados={ocupados}
          erros={erros}
        />
      </div>

      {/* Timeline de Ocupação do Dia abaixo da seleção */}
      {data && (
        <TimelineDia data={data} ocupados={ocupados} gruposSelecionados={rascunho?.grupos || []} />
      )}
    </div>
  );
}
