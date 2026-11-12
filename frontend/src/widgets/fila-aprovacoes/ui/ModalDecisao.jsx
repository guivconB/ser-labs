import { useState } from 'react';
import { formatRelativeDate } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { TextArea } from '@/shared/ui/Field';
import { Modal } from '@/shared/ui/Modal';
import './ModalDecisao.css';

export function ModalDecisao({
  open,
  tipo,
  reserva,
  loading = false,
  erroConflito = null,
  onConfirm,
  onClose,
}) {
  const [justificativa, setJustificativa] = useState('');
  const [erro, setErro] = useState('');

  if (!reserva) return null;

  const ehAprovacao = tipo === 'APROVAR';
  const titulo = ehAprovacao ? 'Aprovar agendamento' : 'Rejeitar agendamento';
  const labelBotaoConfirmar = ehAprovacao ? 'Confirmar Aprovação' : 'Confirmar Rejeição';
  const dataFormatada = reserva.data ? formatRelativeDate(reserva.data) : 'Data não informada';

  const handleConfirm = () => {
    const textoLimpo = justificativa.trim();
    if (!ehAprovacao && !textoLimpo) {
      setErro('Informe obrigatoriamente o motivo da recusa.');
      return;
    }
    setErro('');
    onConfirm(textoLimpo || null);
  };

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={titulo}
      size="md"
      closeOnBackdrop={!loading}
      footer={
        <div className="modal-decisao__acoes">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button
            variant={ehAprovacao ? 'primary' : 'danger'}
            onClick={handleConfirm}
            loading={loading}
            disabled={!ehAprovacao && !justificativa.trim()}
          >
            {labelBotaoConfirmar}
          </Button>
        </div>
      }
    >
      <div className="modal-decisao__conteudo">
        <div className="modal-decisao__resumo">
          <div className="modal-decisao__campo">
            <span className="modal-decisao__rotulo">Código:</span>
            <span className="modal-decisao__valor">
              <code>{reserva.codigo || `#${reserva.id}`}</code>
            </span>
          </div>
          <div className="modal-decisao__campo">
            <span className="modal-decisao__rotulo">Laboratório:</span>
            <span className="modal-decisao__valor">{reserva.laboratorio?.nome || '—'}</span>
          </div>
          <div className="modal-decisao__campo">
            <span className="modal-decisao__rotulo">Solicitante:</span>
            <span className="modal-decisao__valor">{reserva.docente_nome || '—'}</span>
          </div>
          <div className="modal-decisao__campo">
            <span className="modal-decisao__rotulo">Data e Horário:</span>
            <span className="modal-decisao__valor">
              {dataFormatada} ({reserva.hora_inicio} – {reserva.hora_fim})
            </span>
          </div>
          <div className="modal-decisao__campo">
            <span className="modal-decisao__rotulo">Disciplina:</span>
            <span className="modal-decisao__valor">
              {reserva.disciplina} {reserva.curso ? `(${reserva.curso})` : ''}
            </span>
          </div>
          <div className="modal-decisao__campo">
            <span className="modal-decisao__rotulo">Lotação:</span>
            <span className="modal-decisao__valor">{reserva.qtd_alunos} alunos</span>
          </div>
        </div>

        {ehAprovacao ? (
          <p className="modal-decisao__aviso modal-decisao__aviso--info">
            Ao confirmar, a reserva será oficializada na grade e o docente será notificado.
          </p>
        ) : (
          <p className="modal-decisao__aviso modal-decisao__aviso--danger">
            Ao rejeitar, o horário solicitado será liberado e o docente receberá o motivo da recusa.
          </p>
        )}

        {erroConflito && (
          <div className="modal-decisao__erro-conflito" role="alert">
            {erroConflito}
          </div>
        )}

        <div className="modal-decisao__form">
          <TextArea
            label={ehAprovacao ? 'Observação ou justificativa (opcional)' : 'Motivo da recusa *'}
            placeholder={
              ehAprovacao
                ? 'Informações adicionais para o docente (opcional)...'
                : 'Explique detalhadamente o motivo da recusa (obrigatório)...'
            }
            value={justificativa}
            onChange={(e) => {
              setJustificativa(e.target.value);
              if (erro) setErro('');
            }}
            error={erro}
            rows={4}
            maxLength={2000}
            showCount
            disabled={loading}
          />
        </div>
      </div>
    </Modal>
  );
}
