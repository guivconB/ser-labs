import { useEffect, useState } from 'react';
import { cancelarReserva, downloadPap, getReserva } from '../../api/reservaApi.js';
import { formatRelativeDate } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import { getAreaLabel, getStatusLabel, getStatusModifier } from '../../model/labels.js';
import './ReservaDetalhesModal.css';

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback abaixo
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  textarea.setAttribute('readonly', '');
  document.body.appendChild(textarea);
  try {
    textarea.select();
    return Boolean(document.execCommand('copy'));
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

function DownloadIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export function ReservaDetalhesModal({ open, reserva: reservaProp, onClose, onCancelada }) {
  const toast = useToast();
  const [detalheCarregado, setDetalheCarregado] = useState(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [downloadingPap, setDownloadingPap] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let ativo = true;
    if (open && reservaProp?.id) {
      getReserva(reservaProp.id)
        .then((dados) => {
          if (ativo && dados) setDetalheCarregado(dados);
        })
        .catch(() => {
          // Mantém os dados da prop caso a busca falhe
        });
    }
    return () => {
      ativo = false;
      setDetalheCarregado(null);
    };
  }, [open, reservaProp?.id]);

  if (!reservaProp) return null;

  const reserva = detalheCarregado ? { ...reservaProp, ...detalheCarregado } : reservaProp;

  const areaCodigo =
    reserva.laboratorio?.area_codigo || reserva.area_codigo || reserva.area || 'SAUDE';
  const areaNome = getAreaLabel(areaCodigo);
  const statusLabel = getStatusLabel(reserva.status);
  const statusModifier = getStatusModifier(reserva.status);
  const dataRelativa = reserva.data ? formatRelativeDate(reserva.data) : 'Data não informada';
  const horarios = Array.isArray(reserva.horarios) ? reserva.horarios : [];
  const ehCancelavel = reserva.status === 'PENDENTE' || reserva.status === 'APROVADA';
  const temArquivoPap = Boolean(reserva.pap?.nome_arquivo || reserva.pap?.tamanho_bytes);
  const temPap = Boolean(reserva.pap_codigo || reserva.pap);

  const handleCopy = async () => {
    if (!reserva.codigo) return;
    const ok = await copyToClipboard(reserva.codigo);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleBaixarPap = async () => {
    setDownloadingPap(true);
    try {
      const nomeArquivo = reserva.pap?.nome_arquivo || `pap-${reserva.codigo || reserva.id}.pdf`;
      await downloadPap(reserva.id, nomeArquivo);
      toast.success('Download da PAP iniciado!');
    } catch (err) {
      toast.error(err?.message || 'Erro ao baixar o anexo da PAP.');
    } finally {
      setDownloadingPap(false);
    }
  };

  const handleConfirmarCancelamento = async () => {
    setCancelando(true);
    try {
      await cancelarReserva(reserva.id);
      toast.success('Reserva cancelada com sucesso!');
      setConfirmCancelOpen(false);
      onCancelada?.(reserva.id);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Não foi possível cancelar a reserva.');
    } finally {
      setCancelando(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={cancelando ? undefined : onClose}
        size="lg"
        title={reserva.codigo ? `Reserva ${reserva.codigo}` : 'Reserva'}
        footer={
          <div className="reserva-detalhes__footer">
            {ehCancelavel && (
              <Button
                variant="outline"
                className="reserva-detalhes__btn-cancelar"
                onClick={() => setConfirmCancelOpen(true)}
                disabled={cancelando}
              >
                Cancelar Reserva
              </Button>
            )}
            <Button variant="primary" onClick={onClose} disabled={cancelando}>
              Fechar
            </Button>
          </div>
        }
      >
        <div className="reserva-detalhes__conteudo">
          {/* Cabeçalho do Card */}
          <div className="reserva-detalhes__topo">
            <div className="reserva-detalhes__codigo-bloco">
              <span className="reserva-detalhes__rotulo">Código da reserva:</span>
              <div className="reserva-detalhes__codigo-linha">
                <code className="reserva-detalhes__codigo-val">
                  {reserva.codigo || `#${reserva.id}`}
                </code>
                <button
                  type="button"
                  className="reserva-detalhes__btn-copiar"
                  onClick={handleCopy}
                  aria-label="Copiar código"
                  title="Copiar código"
                >
                  {copied ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
            </div>

            <div className="reserva-detalhes__badges">
              <span
                className={`reserva-detalhes__area-chip reserva-detalhes__area-chip--${areaCodigo.toLowerCase()}`}
              >
                {areaNome}
              </span>
              <span
                className={`reserva-detalhes__status reserva-detalhes__status--${statusModifier}`}
              >
                {statusLabel}
              </span>
            </div>
          </div>

          {/* Grid de Informações Chave */}
          <div className="reserva-detalhes__grid">
            <div className="reserva-detalhes__item">
              <span className="reserva-detalhes__label">Laboratório</span>
              <span className="reserva-detalhes__valor reserva-detalhes__valor--destaque">
                {reserva.laboratorio?.nome || '—'}
              </span>
              {reserva.laboratorio?.localizacao && (
                <span className="reserva-detalhes__sub">{reserva.laboratorio.localizacao}</span>
              )}
            </div>

            <div className="reserva-detalhes__item">
              <span className="reserva-detalhes__label">Data e Horário</span>
              <span className="reserva-detalhes__valor">
                {dataRelativa} ({reserva.hora_inicio} – {reserva.hora_fim})
              </span>
              <span className="reserva-detalhes__sub">{reserva.data}</span>
            </div>

            <div className="reserva-detalhes__item">
              <span className="reserva-detalhes__label">Disciplina e Curso</span>
              <span className="reserva-detalhes__valor">{reserva.disciplina || '—'}</span>
              <span className="reserva-detalhes__sub">{reserva.curso || '—'}</span>
            </div>

            <div className="reserva-detalhes__item">
              <span className="reserva-detalhes__label">Turma e Lotação</span>
              <span className="reserva-detalhes__valor">
                {reserva.periodo_turma || 'Turma não informada'}
              </span>
              <span className="reserva-detalhes__sub">
                {reserva.qtd_alunos} alunos matriculados
              </span>
            </div>

            <div className="reserva-detalhes__item reserva-detalhes__item--full">
              <span className="reserva-detalhes__label">Procedimento de Aula Prática (PAP)</span>
              <div className="reserva-detalhes__pap-linha">
                <span className="reserva-detalhes__valor">
                  {temPap ? reserva.pap_codigo || reserva.pap?.codigo || 'Anexada' : 'Sem PAP'}
                </span>
                {temArquivoPap && (
                  <button
                    type="button"
                    className="reserva-detalhes__btn-pap"
                    onClick={handleBaixarPap}
                    disabled={downloadingPap}
                  >
                    <DownloadIcon />
                    <span>{downloadingPap ? 'Baixando...' : 'Baixar arquivo PAP'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Divisão de grupos (fracionamento) */}
          {horarios.length > 1 && (
            <div className="reserva-detalhes__grupos">
              <h4 className="reserva-detalhes__secao-titulo">
                Horários Fracionados por Grupo ({horarios.length} grupos):
              </h4>
              <ul className="reserva-detalhes__grupos-lista">
                {horarios.map((bloco, idx) => (
                  <li key={idx} className="reserva-detalhes__grupo-item">
                    <span className="reserva-detalhes__grupo-num">
                      Grupo {bloco.grupo ?? idx + 1}:
                    </span>
                    <span className="reserva-detalhes__grupo-hora">
                      {bloco.hora_inicio} – {bloco.hora_fim}
                    </span>
                    {bloco.qtd_alunos && (
                      <span className="reserva-detalhes__grupo-qtd">
                        ({bloco.qtd_alunos} alunos)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Observações da Reserva */}
          {reserva.observacao && (
            <div className="reserva-detalhes__observacao">
              <span className="reserva-detalhes__label">Observações do Docente:</span>
              <p className="reserva-detalhes__observacao-texto">
                &ldquo;{reserva.observacao}&rdquo;
              </p>
            </div>
          )}

          {/* Justificativa de Decisão (Rejeição ou Observação da Aprovação) */}
          {reserva.status === 'REJEITADA' && reserva.justificativa && (
            <div className="reserva-detalhes__justificativa reserva-detalhes__justificativa--rejeitada">
              <span className="reserva-detalhes__label">Motivo da Rejeição:</span>
              <p className="reserva-detalhes__justificativa-texto">{reserva.justificativa}</p>
            </div>
          )}

          {reserva.status === 'APROVADA' && reserva.justificativa && (
            <div className="reserva-detalhes__justificativa reserva-detalhes__justificativa--aprovada">
              <span className="reserva-detalhes__label">Observações da Coordenação / Técnico:</span>
              <p className="reserva-detalhes__justificativa-texto">{reserva.justificativa}</p>
            </div>
          )}

          {/* Feedback já registrado */}
          {reserva.feedback && (
            <div className="reserva-detalhes__feedback">
              <span className="reserva-detalhes__label">Feedback pós-aula registrado:</span>
              <p className="reserva-detalhes__feedback-texto">
                <strong>Nota:</strong> {reserva.feedback.nota} de 5
                {reserva.feedback.comentario && ` — "${reserva.feedback.comentario}"`}
              </p>
            </div>
          )}
        </div>
      </Modal>

      {/* Diálogo de Confirmação de Cancelamento */}
      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancelar agendamento?"
        message="Tem certeza de que deseja cancelar esta reserva? O laboratório será liberado imediatamente para outros professores."
        confirmLabel="Sim, cancelar reserva"
        cancelLabel="Manter agendamento"
        variant="danger"
        loading={cancelando}
        onConfirm={handleConfirmarCancelamento}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </>
  );
}
