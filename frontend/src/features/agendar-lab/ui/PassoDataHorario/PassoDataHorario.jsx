import { useEffect, useState } from 'react';
import { getDisponibilidadeDia } from '@/entities/reserva';
import { getUser } from '@/shared/lib';
import { FormPedirTroca } from './FormPedirTroca.jsx';
import { SeletorData } from './SeletorData.jsx';
import { SeletorHorarios } from './SeletorHorarios.jsx';
import { TimelineDia } from './TimelineDia.jsx';
import './PassoDataHorario.css';

export function PassoDataHorario({
  rascunho,
  onChange,
  dispatch,
  erros = {},
  agora = new Date(),
  ocupados: ocupadosProp,
  erroOcupados: erroOcupadosProp,
}) {
  const labId = rascunho?.laboratorio?.id;
  const data = rascunho?.data;
  const [ocupadosLocal, setOcupadosLocal] = useState([]);
  const [erroLocal, setErroLocal] = useState(null);
  const [trocaAlvo, setTrocaAlvo] = useState(null);
  const usuario = getUser();
  const ehDocente = usuario?.perfil === 'DOCENTE';

  // Só dá para pedir o horário confirmado de outro professor
  const podePedirTroca = (bloco) =>
    ehDocente &&
    bloco?.status === 'APROVADA' &&
    bloco?.id != null &&
    Number(bloco.docente_id) !== Number(usuario?.id);

  const usarProp = ocupadosProp !== undefined;
  const ocupados = usarProp ? ocupadosProp : ocupadosLocal;
  const erroOcupados = usarProp ? erroOcupadosProp : erroLocal;

  useEffect(() => {
    if (usarProp || !labId || !data) {
      return undefined;
    }
    let ativo = true;
    getDisponibilidadeDia(labId, data)
      .then((dataResp) => {
        if (!ativo) return;
        setOcupadosLocal(Array.isArray(dataResp) ? dataResp : []);
        setErroLocal(null);
      })
      .catch((err) => {
        if (!ativo) return;
        setOcupadosLocal([]);
        setErroLocal(err?.message || 'Não foi possível carregar a ocupação deste dia.');
      });

    return () => {
      ativo = false;
    };
  }, [usarProp, labId, data]);

  return (
    <div className="passo-data-horario">
      {erroOcupados && (
        <div className="agendar-lab-modal__validation-alert" role="alert">
          {erroOcupados}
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
        <TimelineDia
          data={data}
          ocupados={ocupados}
          gruposSelecionados={rascunho?.grupos || []}
          onPedirTroca={ehDocente ? setTrocaAlvo : undefined}
          podePedirTroca={podePedirTroca}
        />
      )}

      {trocaAlvo && trocaAlvo.data === data && (
        <FormPedirTroca
          key={trocaAlvo.id}
          alvo={trocaAlvo}
          rascunho={rascunho}
          agora={agora}
          onFechar={() => setTrocaAlvo(null)}
        />
      )}
    </div>
  );
}
