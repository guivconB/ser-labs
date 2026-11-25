import { useEffect, useState } from 'react';
import { getDisponibilidadeDia } from '@/entities/reserva';
import { useSession } from '@/entities/user';
import { estaForaDaAntecedencia } from '../../model/troca.js';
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
  agora: agoraProp,
  ocupados: ocupadosProp,
  erroOcupados: erroOcupadosProp,
}) {
  const [agoraPadrao] = useState(() => new Date());
  const agora = agoraProp ?? agoraPadrao;
  const labId = rascunho?.laboratorio?.id;
  const data = rascunho?.data;
  const antecedencia = Number(rascunho?.area?.antecedencia_min_horas ?? 72);
  const [ocupadosLocal, setOcupadosLocal] = useState([]);
  const [erroLocal, setErroLocal] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [trocaAlvo, setTrocaAlvo] = useState(null);
  const { user: usuario } = useSession();
  const ehDocente = usuario?.perfil === 'DOCENTE';

  // Só dá para pedir o horário confirmado de outro professor e fora das 72 h
  const podePedirTroca = (bloco) =>
    ehDocente &&
    bloco?.status === 'APROVADA' &&
    bloco?.id != null &&
    Number(bloco.docente_id) !== Number(usuario?.id) &&
    estaForaDaAntecedencia(
      bloco.data ?? data,
      bloco.hora_inicio ?? bloco.inicio,
      agora,
      antecedencia,
    );

  const usarProp = ocupadosProp !== undefined;
  const ocupados = usarProp ? ocupadosProp : ocupadosLocal;
  const erroOcupados = usarProp ? erroOcupadosProp : erroLocal;

  useEffect(() => {
    if (usarProp) return undefined;
    const handleTrocaAceita = () => setReloadTick((prev) => prev + 1);
    window.addEventListener('serlabs:troca-aceita', handleTrocaAceita);
    return () => window.removeEventListener('serlabs:troca-aceita', handleTrocaAceita);
  }, [usarProp]);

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
  }, [usarProp, labId, data, reloadTick]);

  const trocaAtiva =
    trocaAlvo && trocaAlvo.bloco.data === data && Number(trocaAlvo.labId) === Number(labId)
      ? trocaAlvo.bloco
      : null;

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
          onPedirTroca={ehDocente ? (bloco) => setTrocaAlvo({ bloco, labId }) : undefined}
          podePedirTroca={podePedirTroca}
        />
      )}

      {trocaAtiva && (
        <FormPedirTroca
          key={trocaAtiva.id}
          alvo={trocaAtiva}
          rascunho={rascunho}
          agora={agora}
          onFechar={() => setTrocaAlvo(null)}
        />
      )}
    </div>
  );
}
