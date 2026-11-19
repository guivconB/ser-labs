import { useState } from 'react';
import { enviarFeedback } from '@/entities/reserva';
import { Button } from '@/shared/ui/Button';
import { TextArea } from '@/shared/ui/Field';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';
import './ModalFeedbackLab.css';

const OPCOES_AVALIACAO = [
  { valor: 1, label: 'Péssimo', cor: 'pessimo' },
  { valor: 2, label: 'Ruim', cor: 'ruim' },
  { valor: 3, label: 'Neutro', cor: 'neutro' },
  { valor: 4, label: 'Bom', cor: 'bom' },
  { valor: 5, label: 'Excelente', cor: 'excelente' },
];

function CheckSuccessIcon() {
  return (
    <svg
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#10b981"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="8 12 11 15 16 9" />
    </svg>
  );
}

export function ModalFeedbackLab({ open, reserva, onClose, onFeedbackEnviado }) {
  const toast = useToast();
  const [nota, setNota] = useState(null);
  const [comentario, setComentario] = useState('');
  const [loading, setLoading] = useState(false);
  const [concluido, setConcluido] = useState(false);

  if (!reserva) return null;

  const labNome = reserva.laboratorio?.nome || 'o laboratório';

  const handleEnviar = async () => {
    if (!nota) return;

    setLoading(true);
    try {
      const blocoId = reserva.bloco_id ?? reserva.id;
      const payload = {
        reservaBlocoId: blocoId,
        reservaId: reserva.id,
        nota,
        comentario: comentario.trim() || null,
      };
      await enviarFeedback(payload);
      setConcluido(true);
      toast.success('Feedback registrado com sucesso!');
      onFeedbackEnviado?.(reserva.id, payload);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível registrar seu feedback.');
    } finally {
      setLoading(false);
    }
  };

  const handleFechar = () => {
    if (loading) return;
    setNota(null);
    setComentario('');
    setConcluido(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleFechar}
      size="md"
      title={concluido ? 'Feedback Concluído!' : 'Deixar feedback'}
      closeOnBackdrop={!loading}
      footer={
        <div className="feedback-modal__acoes">
          {concluido ? (
            <Button variant="primary" onClick={handleFechar}>
              Concluir
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={handleFechar} disabled={loading}>
                Pular
              </Button>
              <Button
                variant="primary"
                onClick={handleEnviar}
                loading={loading}
                disabled={nota === null}
              >
                Finalizar
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="feedback-modal__corpo">
        {concluido ? (
          <div className="feedback-modal__sucesso" role="status">
            <CheckSuccessIcon />
            <h3 className="feedback-modal__sucesso-titulo">Obrigado pelo seu retorno!</h3>
            <p className="feedback-modal__sucesso-texto">
              Sua avaliação ajuda a coordenação e a equipe técnica a manter {labNome} em excelente
              estado para as próximas aulas práticas.
            </p>
          </div>
        ) : (
          <>
            <p className="feedback-modal__subtitulo">
              Como estava {labNome} durante a realização da sua aula?
            </p>

            {/* Chips de Avaliação */}
            <div
              className="feedback-modal__chips"
              role="radiogroup"
              aria-label="Avaliação geral do laboratório"
            >
              {OPCOES_AVALIACAO.map((opcao) => {
                const selecionado = nota === opcao.valor;
                return (
                  <button
                    key={opcao.valor}
                    type="button"
                    role="radio"
                    aria-checked={selecionado}
                    className={[
                      'feedback-modal__chip',
                      `feedback-modal__chip--${opcao.cor}`,
                      selecionado && 'feedback-modal__chip--selecionado',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setNota(opcao.valor)}
                    disabled={loading}
                  >
                    <span className="feedback-modal__chip-ponto" aria-hidden="true" />
                    <span>{opcao.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Campo de Comentário Opcional */}
            <div className="feedback-modal__comentario">
              <TextArea
                label="Comentário sobre o laboratório (opcional)"
                placeholder="Conte mais sobre limpeza, conservação dos equipamentos, ar-condicionado ou sugestões..."
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                maxLength={500}
                showCount
                rows={3}
                disabled={loading}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
