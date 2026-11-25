import { useEffect, useMemo, useRef, useState } from 'react';
import { getMinhasReservas } from '@/entities/reserva';
import { formatarHorarioTroca, solicitarTroca } from '@/entities/troca';
import { Button } from '@/shared/ui/Button';
import { SelectField, TextArea, TextField } from '@/shared/ui/Field';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { useToast } from '@/shared/ui/Toast';
import { blocosParaOferecer } from '../../model/troca.js';

const MODO = { OFERECER: 'OFERECER', SO_PEDIR: 'SO_PEDIR' };

const OPCOES_MODO = [
  { value: MODO.OFERECER, label: 'Oferecer um horário meu' },
  { value: MODO.SO_PEDIR, label: 'Só pedir' },
];

// Pedido de troca do horário `alvo` (um bloco confirmado de outro professor, vindo da timeline).
export function FormPedirTroca({ alvo, rascunho, agora, onFechar }) {
  const toast = useToast();
  const secaoRef = useRef(null);
  const [agoraPadrao] = useState(() => new Date());
  const agoraEfetivo = agora ?? agoraPadrao;
  const laboratorioId = rascunho?.laboratorio?.id;
  const ehSaude =
    rascunho?.area?.codigo === 'SAUDE' || rascunho?.laboratorio?.area_codigo === 'SAUDE';
  const antecedencia = Number(rascunho?.area?.antecedencia_min_horas ?? 72);
  const lotacaoRaw = rascunho?.laboratorio?.capacidade ?? rascunho?.area?.lotacao_padrao;
  const lotacao = lotacaoRaw != null && Number(lotacaoRaw) > 0 ? Number(lotacaoRaw) : null;

  const [meus, setMeus] = useState(null);
  const [erroMeus, setErroMeus] = useState(null);
  const [tentativaMeus, setTentativaMeus] = useState(0);
  const [modoEscolhido, setModoEscolhido] = useState(null);
  const [blocoOferecido, setBlocoOferecido] = useState('');
  const [curso, setCurso] = useState(rascunho?.turma?.curso ?? '');
  const [disciplina, setDisciplina] = useState(rascunho?.turma?.disciplina ?? '');
  const [qtdAlunos, setQtdAlunos] = useState(String(rascunho?.turma?.qtd_alunos ?? ''));
  const [papCodigo, setPapCodigo] = useState(rascunho?.pap_codigo ?? '');
  const [mensagem, setMensagem] = useState('');
  const [erros, setErros] = useState({});
  const [erroEnvio, setErroEnvio] = useState(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    secaoRef.current?.focus();
  }, [alvo?.id]);

  useEffect(() => {
    let ativo = true;
    getMinhasReservas()
      .then((lista) => {
        if (ativo) {
          setErroMeus(null);
          setMeus(lista);
        }
      })
      .catch((erro) => {
        if (ativo) {
          setErroMeus(erro?.message || 'Não foi possível carregar seus horários.');
          setMeus([]);
        }
      });
    return () => {
      ativo = false;
    };
  }, [tentativaMeus]);

  const recarregarMeus = () => {
    setErroMeus(null);
    setMeus(null);
    setTentativaMeus((valor) => valor + 1);
  };

  const opcoes = useMemo(
    () => (meus ? blocosParaOferecer(meus, laboratorioId, agoraEfetivo, antecedencia) : []),
    [meus, laboratorioId, agoraEfetivo, antecedencia],
  );
  const modo = modoEscolhido ?? (opcoes.length > 0 ? MODO.OFERECER : MODO.SO_PEDIR);

  const limparErro = (campo) => {
    setErros((anterior) => (anterior[campo] ? { ...anterior, [campo]: undefined } : anterior));
  };

  const handleModoChange = (novoModo) => {
    setModoEscolhido(novoModo);
    setErros({});
  };

  const validar = () => {
    const novos = {};
    if (modo === MODO.OFERECER) {
      if (!blocoOferecido) novos.blocoOferecido = 'Escolha o horário que você oferece';
    } else {
      if (!curso.trim()) novos.curso = 'Informe o curso';
      const qtdNum = Number(qtdAlunos);
      if (!String(qtdAlunos).trim() || !Number.isInteger(qtdNum) || qtdNum < 1) {
        novos.qtdAlunos = 'Informe uma quantidade inteira de alunos (mínimo 1)';
      } else if (lotacao !== null && qtdNum > lotacao) {
        novos.qtdAlunos = `A capacidade máxima deste laboratório é de ${lotacao} alunos`;
      }
      if (ehSaude && !disciplina.trim()) novos.disciplina = 'Informe a disciplina';
      if (ehSaude && !papCodigo.trim()) novos.papCodigo = 'Informe o código da PAP';
    }
    setErros(novos);
    return Object.keys(novos).length === 0;
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    setErroEnvio(null);
    if (!validar()) return;

    setEnviando(true);
    try {
      await solicitarTroca({
        blocoAlvoId: alvo.id,
        blocoOferecidoId: modo === MODO.OFERECER ? Number(blocoOferecido) : null,
        mensagem,
        curso,
        disciplina,
        qtdAlunos,
        papCodigo,
      });
      toast.success('Pedido de troca enviado! A resposta aparece no sino de notificações.');
      onFechar?.();
    } catch (erro) {
      setErroEnvio(erro?.message || 'Não foi possível enviar o pedido de troca.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section
      className="pedir-troca"
      aria-labelledby="titulo-pedir-troca"
      ref={secaoRef}
      tabIndex={-1}
    >
      <h5 id="titulo-pedir-troca" className="pedir-troca__titulo">
        Pedir troca de horário
      </h5>
      <p className="pedir-troca__alvo">
        Horário de <strong>{alvo.docente_nome || 'outro professor'}</strong>:{' '}
        <strong>{formatarHorarioTroca(alvo)}</strong>
        {alvo.disciplina ? ` · ${alvo.disciplina}` : ''}
      </p>

      <form className="pedir-troca__form" onSubmit={enviar} noValidate>
        <SegmentedControl
          ariaLabel="Como pedir a troca"
          options={OPCOES_MODO}
          value={modo}
          onChange={handleModoChange}
        />

        {erroMeus && (
          <div className="agendar-lab-modal__validation-alert" role="alert">
            <span>{erroMeus} </span>
            <Button type="button" size="sm" variant="outline" onClick={recarregarMeus}>
              Tentar de novo
            </Button>
          </div>
        )}

        {modo === MODO.OFERECER ? (
          meus === null ? (
            <p className="pedir-troca__ajuda" role="status">
              Carregando seus horários...
            </p>
          ) : erroMeus ? null : opcoes.length === 0 ? (
            <p className="pedir-troca__ajuda">
              Você não tem horário aprovado neste laboratório com mais de {antecedencia} h de
              antecedência para oferecer. Use &quot;Só pedir&quot;.
            </p>
          ) : (
            <SelectField
              label="Horário que você oferece"
              value={blocoOferecido}
              onChange={(e) => {
                setBlocoOferecido(e.target.value);
                limparErro('blocoOferecido');
              }}
              error={erros.blocoOferecido}
              options={opcoes.map((bloco) => ({
                value: String(bloco.id),
                label: `${formatarHorarioTroca(bloco)}${bloco.disciplina ? ` · ${bloco.disciplina}` : ''}`,
              }))}
            />
          )
        ) : (
          <>
            <p className="pedir-troca__ajuda">
              Se o professor aceitar, o horário vira uma reserva sua, já aprovada.
            </p>
            <div className="pedir-troca__campos">
              <TextField
                label="Curso"
                value={curso}
                onChange={(e) => {
                  setCurso(e.target.value);
                  limparErro('curso');
                }}
                error={erros.curso}
                maxLength={120}
              />
              <TextField
                label={ehSaude ? 'Disciplina' : 'Disciplina (opcional)'}
                value={disciplina}
                onChange={(e) => {
                  setDisciplina(e.target.value);
                  limparErro('disciplina');
                }}
                error={erros.disciplina}
                maxLength={120}
              />
              <TextField
                label="Quantidade de alunos"
                type="number"
                min={1}
                max={lotacao ?? undefined}
                inputMode="numeric"
                value={qtdAlunos}
                onChange={(e) => {
                  setQtdAlunos(e.target.value);
                  limparErro('qtdAlunos');
                }}
                error={erros.qtdAlunos}
              />
              {ehSaude && (
                <TextField
                  label="Código da PAP"
                  value={papCodigo}
                  onChange={(e) => {
                    setPapCodigo(e.target.value);
                    limparErro('papCodigo');
                  }}
                  error={erros.papCodigo}
                  maxLength={30}
                />
              )}
            </div>
          </>
        )}

        <TextArea
          label="Mensagem para o professor (opcional)"
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          rows={2}
          maxLength={500}
          showCount
        />

        {erroEnvio && (
          <p className="agendar-lab-modal__validation-alert" role="alert">
            {erroEnvio}
          </p>
        )}

        <div className="pedir-troca__acoes">
          <Button type="button" variant="outline" size="sm" onClick={onFechar}>
            Voltar
          </Button>
          <Button type="submit" size="sm" loading={enviando} disabled={enviando}>
            Enviar pedido
          </Button>
        </div>
      </form>
    </section>
  );
}
