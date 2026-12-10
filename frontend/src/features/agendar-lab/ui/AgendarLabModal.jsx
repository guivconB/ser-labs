import {
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { criarReserva, getDisponibilidadeDia, validarReserva } from '@/entities/reserva';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Modal } from '@/shared/ui/Modal';
import { Stepper } from '@/shared/ui/Stepper';
import { useToast } from '@/shared/ui/Toast';
import {
  normalizarRascunhoParaValidacao,
  RASCUNHO_INICIAL,
  rascunhoReducer,
  rascunhoTemDados,
} from '../model/rascunho.js';
import { PASSOS } from './passos.js';
import { PedidoEnviado } from './PedidoEnviado';
import './AgendarLabModal.css';

function extrairMensagensDeValidacao(resultado) {
  if (!resultado) return { valido: true, mensagens: [], errosPorCampo: {} };

  if (typeof resultado.valido === 'boolean') {
    if (resultado.valido) return { valido: true, mensagens: [], errosPorCampo: {} };
    const lista = Array.isArray(resultado.erros) ? resultado.erros : [];
    const mensagens = lista.map((e) => (typeof e === 'string' ? e : e?.mensagem)).filter(Boolean);
    const errosPorCampo = {};
    for (const item of lista) {
      if (item && typeof item === 'object' && item.campo && item.mensagem) {
        errosPorCampo[item.campo] = item.mensagem;
      }
    }
    return {
      valido: false,
      mensagens: mensagens.length > 0 ? mensagens : ['Verifique os campos obrigatórios.'],
      errosPorCampo,
    };
  }

  if (Array.isArray(resultado)) {
    const mensagens = resultado
      .map((e) => (typeof e === 'string' ? e : e?.mensagem))
      .filter(Boolean);
    return {
      valido: mensagens.length === 0,
      mensagens,
      errosPorCampo: {},
    };
  }

  if (typeof resultado === 'object') {
    const entradas = Object.entries(resultado).filter(([, valor]) => Boolean(valor));
    if (entradas.length === 0) {
      return { valido: true, mensagens: [], errosPorCampo: {} };
    }
    const mensagens = [];
    const errosPorCampo = {};
    for (const [campo, valor] of entradas) {
      if (Array.isArray(valor)) {
        const msgs = valor.map((v) => (typeof v === 'string' ? v : v?.mensagem)).filter(Boolean);
        mensagens.push(...msgs);
        if (msgs[0]) errosPorCampo[campo] = msgs[0];
      } else if (typeof valor === 'string') {
        mensagens.push(valor);
        errosPorCampo[campo] = valor;
      } else if (valor && typeof valor === 'object' && valor.mensagem) {
        mensagens.push(valor.mensagem);
        errosPorCampo[campo] = valor.mensagem;
      }
    }
    return {
      valido: mensagens.length === 0,
      mensagens,
      errosPorCampo,
    };
  }

  return { valido: true, mensagens: [], errosPorCampo: {} };
}

export function AgendarLabModal({
  open,
  onClose,
  onCriada,
  rascunhoInicial = RASCUNHO_INICIAL,
  passos = PASSOS,
  passoInicial = 0,
}) {
  const toast = useToast();
  const [rascunho, dispatch] = useReducer(rascunhoReducer, rascunhoInicial);
  const [passoIndex, setPassoIndex] = useState(passoInicial);
  const [agora, setAgora] = useState(() => new Date());
  const [errosPasso, setErrosPasso] = useState([]);
  const [mapaErrosPasso, setMapaErrosPasso] = useState({});
  const [confirmarDescarteAberto, setConfirmarDescarteAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroConflito, setErroConflito] = useState(null);
  const [erroEnvio, setErroEnvio] = useState(null);
  const [pedidoCriado, setPedidoCriado] = useState(null);
  const [ocupados, setOcupados] = useState([]);
  const [erroOcupados, setErroOcupados] = useState(null);
  const [carregandoOcupados, setCarregandoOcupados] = useState(false);
  const [reloadOcupadosTick, setReloadOcupadosTick] = useState(0);

  const tituloPassoRef = useRef(null);
  const prevOpenRef = useRef(open);

  const titulosStepper = useMemo(() => passos.map((p) => p.titulo), [passos]);
  const passoAtual = passos[passoIndex] || passos[0];
  const ehPrimeiroPasso = passoIndex === 0;
  const ehUltimoPasso = passoIndex === passos.length - 1;
  const ehPassoRevisao = passoAtual?.id === 'revisao' || ehUltimoPasso;

  const labId = rascunho?.laboratorio?.id;
  const dataRascunho = rascunho?.data;

  const ocupadosAtuais = useMemo(() => {
    return open && labId && dataRascunho ? ocupados : [];
  }, [open, labId, dataRascunho, ocupados]);
  const erroOcupadosAtual = open && labId && dataRascunho ? erroOcupados : null;

  useEffect(() => {
    if (!open) return undefined;
    const handleTrocaAceita = () => setReloadOcupadosTick((prev) => prev + 1);
    window.addEventListener('serlabs:troca-aceita', handleTrocaAceita);
    return () => window.removeEventListener('serlabs:troca-aceita', handleTrocaAceita);
  }, [open]);

  // Busca ocupação do laboratório no dia selecionado
  useEffect(() => {
    if (!open || !labId || !dataRascunho) {
      return undefined;
    }

    let ativo = true;
    getDisponibilidadeDia(labId, dataRascunho)
      .then((dataResp) => {
        if (!ativo) return;
        setOcupados(Array.isArray(dataResp) ? dataResp : []);
        setErroOcupados(null);
        setCarregandoOcupados(false);
      })
      .catch((err) => {
        if (!ativo) return;
        setOcupados([]);
        setErroOcupados(err?.message || 'Não foi possível carregar a ocupação deste dia.');
        setCarregandoOcupados(false);
      });

    return () => {
      ativo = false;
    };
  }, [open, labId, dataRascunho, reloadOcupadosTick]);

  // Ao abrir o modal, recalcula `agora`
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setAgora(new Date());
      setErrosPasso([]);
      setMapaErrosPasso({});
      setErroConflito(null);
      setErroEnvio(null);
    }
    prevOpenRef.current = open;
  }, [open]);

  // Exibe avisos emitidos pelo reducer via toast.info
  useEffect(() => {
    if (rascunho.aviso) {
      toast?.info(rascunho.aviso);
      dispatch({ type: 'LIMPAR_AVISO' });
    }
  }, [rascunho.aviso, toast]);

  // Foca o título do passo sempre que mudar de passo ou abrir o modal
  useEffect(() => {
    if (!open || pedidoCriado) return;
    tituloPassoRef.current?.focus();
  }, [open, passoIndex, pedidoCriado]);

  // Garante que quando o ConfirmDialog estiver aberto, Escape feche apenas o ConfirmDialog
  // e Tab fique confinado aos botões do diálogo de confirmação.
  useEffect(() => {
    if (!confirmarDescarteAberto) return undefined;

    const handleKeyDownCapture = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setConfirmarDescarteAberto(false);
        return;
      }

      if (event.key === 'Tab') {
        const dialogActions = document.querySelector('.ui-confirm-dialog__actions');
        if (!dialogActions) return;
        const botoes = Array.from(dialogActions.querySelectorAll('button:not([disabled])'));
        if (botoes.length < 2) return;

        event.stopImmediatePropagation();

        const first = botoes[0];
        const last = botoes[botoes.length - 1];

        if (event.shiftKey) {
          if (document.activeElement === first || !dialogActions.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !dialogActions.contains(document.activeElement)) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDownCapture, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDownCapture, true);
    };
  }, [confirmarDescarteAberto]);

  // Validação em tempo real para o passo de revisão (bloqueia botão de envio se inválido)
  const validacaoRevisao = useMemo(() => {
    if (!ehPassoRevisao) return { valido: true, erros: [] };
    try {
      return validarReserva(
        normalizarRascunhoParaValidacao(rascunho),
        rascunho.area,
        agora,
        ocupadosAtuais,
      );
    } catch {
      return {
        valido: false,
        erros: [{ campo: 'geral', mensagem: 'Data de referência inválida' }],
      };
    }
  }, [ehPassoRevisao, rascunho, agora, ocupadosAtuais]);

  const irParaPasso = (destino) => {
    let novoIndice = -1;
    if (typeof destino === 'number') {
      novoIndice = destino;
    } else if (typeof destino === 'string') {
      novoIndice = passos.findIndex((p) => p.id === destino);
    }

    if (novoIndice >= 0 && novoIndice < passos.length) {
      if (passos[novoIndice]?.id === 'revisao' || novoIndice === passos.length - 1) {
        setAgora(new Date());
      }
      setErrosPasso([]);
      setMapaErrosPasso({});
      setErroConflito(null);
      setErroEnvio(null);
      setPassoIndex(novoIndice);
    }
  };

  const resetarFluxo = () => {
    dispatch({ type: 'REINICIAR' });
    setPassoIndex(0);
    setErrosPasso([]);
    setMapaErrosPasso({});
    setErroConflito(null);
    setErroEnvio(null);
    setPedidoCriado(null);
    setConfirmarDescarteAberto(false);
    setAgora(new Date());
  };

  const handleTentativaFechar = () => {
    if (enviando) return;

    if (pedidoCriado) {
      const criado = pedidoCriado;
      resetarFluxo();
      onCriada?.(criado);
      onClose?.();
      return;
    }

    if (rascunhoTemDados(rascunho)) {
      setConfirmarDescarteAberto(true);
      return;
    }

    resetarFluxo();
    onClose?.();
  };

  const handleConfirmarDescarte = () => {
    resetarFluxo();
    onClose?.();
  };

  const handleVoltar = () => {
    if (passoIndex > 0) {
      irParaPasso(passoIndex - 1);
    }
  };

  const handleProximo = () => {
    const novoAgora =
      passoIndex + 1 === passos.length - 1 || passos[passoIndex + 1]?.id === 'revisao'
        ? new Date()
        : agora;

    const resultadoBruto = passoAtual?.validar
      ? passoAtual.validar(rascunho, { agora, ocupados: ocupadosAtuais })
      : {};
    const { valido, mensagens, errosPorCampo } = extrairMensagensDeValidacao(resultadoBruto);

    if (!valido) {
      setErrosPasso(mensagens);
      setMapaErrosPasso(errosPorCampo);
      return;
    }

    setErrosPasso([]);
    setMapaErrosPasso({});
    setErroConflito(null);
    setErroEnvio(null);
    if (novoAgora !== agora) {
      setAgora(novoAgora);
    }
    setPassoIndex((prev) => Math.min(prev + 1, passos.length - 1));
  };

  const handleEnviarPedido = async () => {
    const agoraEnvio = new Date();
    setAgora(agoraEnvio);
    setErroConflito(null);
    setErroEnvio(null);

    const checkRevisao = validarReserva(
      normalizarRascunhoParaValidacao(rascunho),
      rascunho.area,
      agoraEnvio,
      ocupadosAtuais,
    );

    if (!checkRevisao.valido) {
      return;
    }

    setEnviando(true);
    try {
      const dadosReserva = {
        laboratorio_id: rascunho.laboratorio?.id,
        turma_id: rascunho.turma?.id ?? null,
        turma: rascunho.turma,
        laboratorio: rascunho.laboratorio,
        area: rascunho.area,
        data: rascunho.data,
        observacao: rascunho.observacao,
        pap: rascunho.pap,
        pap_codigo: rascunho.pap_codigo || null,
        agora: agoraEnvio,
        horarios: (rascunho.grupos || []).map((g, idx) => ({
          data: rascunho.data,
          hora_inicio: g.hora_inicio,
          hora_fim: g.hora_fim,
          grupo: g.grupo ?? idx + 1,
          qtd_alunos: g.qtd_alunos,
        })),
      };

      const resposta = await criarReserva(dadosReserva);
      setPedidoCriado(resposta);
    } catch (err) {
      const mensagem = err?.message || 'Não foi possível enviar o pedido de agendamento.';
      if (err?.status === 409 || /conflit/i.test(mensagem)) {
        setErroConflito(mensagem);
        toast?.error(mensagem);
      } else {
        setErroEnvio(mensagem);
        toast?.error(mensagem);
      }
    } finally {
      setEnviando(false);
    }
  };

  const handleVerMeusLaboratorios = () => {
    const criado = pedidoCriado;
    resetarFluxo();
    onCriada?.(criado);
    onClose?.();
  };

  const handleAgendarOutro = () => {
    resetarFluxo();
  };

  const ComponentePasso = passoAtual?.Componente;
  const PainelLateralPasso = passoAtual?.PainelLateral || passoAtual?.Painel;

  const handleChangeRascunho = useCallback((alteracoes) => {
    if (!alteracoes || typeof alteracoes !== 'object') return;
    if ('modoTurmaManual' in alteracoes) {
      dispatch({
        type: 'DEFINIR_MODO_TURMA',
        payload: alteracoes.modoTurmaManual,
        modoTurmaManual: alteracoes.modoTurmaManual,
      });
    }
    if ('turma' in alteracoes) {
      dispatch({ type: 'DEFINIR_TURMA', payload: alteracoes.turma, turma: alteracoes.turma });
    }
    if ('laboratorio' in alteracoes) {
      dispatch({
        type: 'DEFINIR_LABORATORIO',
        payload: {
          laboratorio: alteracoes.laboratorio,
          area: alteracoes.area ?? alteracoes.laboratorio?.area,
        },
        laboratorio: alteracoes.laboratorio,
        area: alteracoes.area ?? alteracoes.laboratorio?.area,
      });
    }
    if ('area' in alteracoes && !('laboratorio' in alteracoes)) {
      dispatch({
        type: 'DEFINIR_LABORATORIO',
        payload: { laboratorio: null, area: alteracoes.area },
        laboratorio: null,
        area: alteracoes.area,
      });
    }
    if ('data' in alteracoes) {
      dispatch({ type: 'DEFINIR_DATA', payload: alteracoes.data, data: alteracoes.data });
    }
    if ('grupos' in alteracoes) {
      dispatch({ type: 'DEFINIR_GRUPOS', payload: alteracoes.grupos, grupos: alteracoes.grupos });
    }
    if ('pap' in alteracoes) {
      dispatch({ type: 'DEFINIR_PAP', payload: alteracoes.pap, pap: alteracoes.pap });
    }
    if ('pap_codigo' in alteracoes) {
      dispatch({
        type: 'DEFINIR_PAP_CODIGO',
        payload: alteracoes.pap_codigo,
        pap_codigo: alteracoes.pap_codigo,
      });
    }
    if ('observacao' in alteracoes) {
      dispatch({
        type: 'DEFINIR_OBSERVACAO',
        payload: alteracoes.observacao,
        observacao: alteracoes.observacao,
      });
    }
  }, []);

  const asideContent =
    !pedidoCriado && PainelLateralPasso ? (
      isValidElement(PainelLateralPasso) ? (
        PainelLateralPasso
      ) : (
        <PainelLateralPasso
          rascunho={rascunho}
          dispatch={dispatch}
          onChange={handleChangeRascunho}
          agora={agora}
          ocupados={ocupadosAtuais}
        />
      )
    ) : undefined;

  const footerContent = pedidoCriado ? null : (
    <div className="agendar-lab-modal__footer">
      {ehPrimeiroPasso ? (
        <Button variant="outline" onClick={handleTentativaFechar} disabled={enviando}>
          Cancelar
        </Button>
      ) : (
        <Button variant="outline" onClick={handleVoltar} disabled={enviando}>
          Voltar
        </Button>
      )}

      {ehUltimoPasso ? (
        <Button
          variant="primary"
          onClick={handleEnviarPedido}
          loading={enviando}
          disabled={enviando || !validacaoRevisao.valido}
        >
          Enviar pedido
        </Button>
      ) : (
        <Button variant="primary" onClick={handleProximo}>
          Próximo
        </Button>
      )}
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={
          confirmarDescarteAberto ? () => setConfirmarDescarteAberto(false) : handleTentativaFechar
        }
        title="Agendar laboratório"
        size="xl"
        aside={asideContent}
        footer={footerContent}
        initialFocusRef={tituloPassoRef}
      >
        {pedidoCriado ? (
          <PedidoEnviado
            pedido={pedidoCriado}
            onVerMeusLaboratorios={handleVerMeusLaboratorios}
            onAgendarOutro={handleAgendarOutro}
          />
        ) : (
          <div className="agendar-lab-modal__container">
            <Stepper
              steps={titulosStepper}
              current={passoIndex}
              ariaLabel="Progresso do agendamento"
            />

            <div className="agendar-lab-modal__step-header">
              <h3 ref={tituloPassoRef} tabIndex={-1} className="agendar-lab-modal__step-title">
                {passoAtual?.titulo}
              </h3>
            </div>

            {errosPasso.length > 0 && (
              <div className="agendar-lab-modal__validation-alert" role="alert">
                <ul className="agendar-lab-modal__validation-list">
                  {errosPasso.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="agendar-lab-modal__step-body">
              {ComponentePasso && (
                <ComponentePasso
                  rascunho={rascunho}
                  dispatch={dispatch}
                  onChange={handleChangeRascunho}
                  erros={mapaErrosPasso}
                  agora={agora}
                  ocupados={ocupadosAtuais}
                  erroOcupados={erroOcupadosAtual}
                  carregandoOcupados={carregandoOcupados}
                  irParaPasso={irParaPasso}
                  onEditarPasso={irParaPasso}
                  erroConflito={erroConflito}
                  erroEnvio={erroEnvio}
                />
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={open && confirmarDescarteAberto}
        title="Descartar o pedido?"
        message="As informações preenchidas até agora serão perdidas."
        cancelLabel="Continuar editando"
        confirmLabel="Descartar"
        variant="danger"
        onCancel={() => setConfirmarDescarteAberto(false)}
        onConfirm={handleConfirmarDescarte}
      />
    </>
  );
}
