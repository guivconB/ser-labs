import { useEffect, useRef, useState } from 'react';
import {
  formatarHorarioTroca,
  getStatusTrocaLabel,
  getStatusTrocaModifier,
} from '@/entities/troca';
import { Button } from '@/shared/ui/Button';

function OQueOferece({ troca }) {
  if (troca.tipo === 'MUTUA' && troca.bloco_oferecido) {
    return <>em troca de {formatarHorarioTroca(troca.bloco_oferecido)}</>;
  }
  const dados = troca.dados_cessao;
  return (
    <>
      sem oferecer horário
      {dados?.curso ? ` (${dados.curso}, ${dados.qtd_alunos} alunos)` : ''}
    </>
  );
}

function ItemRecebido({ troca, emAcao, onResponder }) {
  const [confirmando, setConfirmando] = useState(false);
  const confirmarBtnRef = useRef(null);
  const ocupado = emAcao === troca.id;
  const bloqueado = Boolean(emAcao);

  useEffect(() => {
    if (confirmando) {
      confirmarBtnRef.current?.focus();
    }
  }, [confirmando]);

  return (
    <li className="trocas-sino__item">
      <p className="trocas-sino__texto">
        <strong>{troca.solicitante?.nome}</strong> pede seu horário de{' '}
        <strong>{formatarHorarioTroca(troca.bloco_alvo)}</strong> no {troca.laboratorio?.nome},{' '}
        <OQueOferece troca={troca} />.
      </p>
      {troca.mensagem && <p className="trocas-sino__mensagem">“{troca.mensagem}”</p>}
      <div className="trocas-sino__acoes">
        {confirmando ? (
          <>
            <span className="trocas-sino__confirmar">Confirmar a troca?</span>
            <Button
              size="sm"
              variant="outline"
              disabled={bloqueado}
              onClick={() => setConfirmando(false)}
            >
              Voltar
            </Button>
            <Button
              ref={confirmarBtnRef}
              size="sm"
              loading={ocupado}
              disabled={bloqueado}
              onClick={async () => {
                const ok = await onResponder(troca.id, 'ACEITAR');
                if (!ok) setConfirmando(false);
              }}
            >
              Confirmar troca
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={bloqueado}
              onClick={() => onResponder(troca.id, 'RECUSAR')}
            >
              Recusar
            </Button>
            <Button size="sm" disabled={bloqueado} onClick={() => setConfirmando(true)}>
              Aceitar
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

// Seção de trocas de horário dentro do dropdown do sino (só para o Docente).
export function TrocasNotificacoes({ trocas }) {
  const [aviso, setAviso] = useState(null);
  const { pendentesRecebidas, pendentesEnviadas, respondidas, erro, carregado, emAcao } = trocas;

  const responder = async (id, acao) => {
    setAviso(null);
    try {
      await trocas.responder(id, acao);
      setAviso({
        tipo: 'ok',
        texto: {
          ACEITAR: 'Troca aceita! Sua agenda já foi atualizada.',
          RECUSAR: 'Pedido de troca recusado.',
          CANCELAR: 'Pedido de troca cancelado.',
        }[acao],
      });
      return true;
    } catch (error) {
      setAviso({
        tipo: 'erro',
        texto: error?.message || 'Não foi possível responder o pedido de troca.',
      });
      return false;
    }
  };

  if (!carregado) {
    return (
      <p className="app-shell__dropdown-text" role="status">
        Carregando pedidos de troca...
      </p>
    );
  }

  if (erro) {
    return (
      <div className="trocas-sino__erro" role="alert">
        <p className="app-shell__dropdown-text">{erro}</p>
        <Button size="sm" variant="outline" onClick={trocas.recarregar}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  const avisoEl = aviso && (
    <p
      className={`trocas-sino__aviso trocas-sino__aviso--${aviso.tipo}`}
      role={aviso.tipo === 'erro' ? 'alert' : 'status'}
    >
      {aviso.texto}
    </p>
  );

  const vazio =
    pendentesRecebidas.length === 0 && pendentesEnviadas.length === 0 && respondidas.length === 0;
  if (vazio) {
    return (
      <>
        {avisoEl}
        <p className="app-shell__dropdown-text">
          Você está em dia! Pedidos de troca de horário e avisos aparecerão aqui.
        </p>
      </>
    );
  }

  return (
    <div className="trocas-sino">
      {avisoEl}
      {pendentesRecebidas.length > 0 && (
        <section aria-labelledby="trocas-recebidas">
          <h4 id="trocas-recebidas" className="trocas-sino__secao">
            Pedidos de troca para você
          </h4>
          <ul className="trocas-sino__lista">
            {pendentesRecebidas.map((troca) => (
              <ItemRecebido key={troca.id} troca={troca} emAcao={emAcao} onResponder={responder} />
            ))}
          </ul>
        </section>
      )}

      {pendentesEnviadas.length > 0 && (
        <section aria-labelledby="trocas-enviadas">
          <h4 id="trocas-enviadas" className="trocas-sino__secao">
            Seus pedidos aguardando resposta
          </h4>
          <ul className="trocas-sino__lista">
            {pendentesEnviadas.map((troca) => (
              <li key={troca.id} className="trocas-sino__item">
                <p className="trocas-sino__texto">
                  Horário de <strong>{troca.destinatario?.nome}</strong> em{' '}
                  <strong>{formatarHorarioTroca(troca.bloco_alvo)}</strong> no{' '}
                  {troca.laboratorio?.nome}.
                </p>
                <div className="trocas-sino__acoes">
                  <Button
                    size="sm"
                    variant="outline"
                    loading={emAcao === troca.id}
                    disabled={Boolean(emAcao)}
                    onClick={() => responder(troca.id, 'CANCELAR')}
                  >
                    Cancelar pedido
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {respondidas.length > 0 && (
        <section aria-labelledby="trocas-recentes">
          <h4 id="trocas-recentes" className="trocas-sino__secao">
            Recentes
          </h4>
          <ul className="trocas-sino__lista">
            {respondidas.map((troca) => (
              <li key={troca.id} className="trocas-sino__item trocas-sino__item--resumo">
                <span className="trocas-sino__texto">
                  {formatarHorarioTroca(troca.bloco_alvo)} · {troca.laboratorio?.nome}
                </span>
                <span
                  className={`trocas-sino__status trocas-sino__status--${getStatusTrocaModifier(troca.status)}`}
                >
                  {getStatusTrocaLabel(troca.status)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
