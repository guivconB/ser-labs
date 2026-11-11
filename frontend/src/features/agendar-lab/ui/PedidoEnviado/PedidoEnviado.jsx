import { useEffect, useRef } from 'react';
import { getStatusLabel } from '@/entities/reserva';
import { Button } from '@/shared/ui/Button';
import './PedidoEnviado.css';

export function PedidoEnviado({ pedido, onVerMeusLaboratorios, onAgendarOutro }) {
  const tituloRef = useRef(null);

  useEffect(() => {
    tituloRef.current?.focus();
  }, []);

  const codigoExibido = pedido?.codigo || (pedido?.id != null ? `#${pedido.id}` : '#00000');
  const statusLabel = getStatusLabel(pedido?.status || 'PENDENTE');

  return (
    <div className="pedido-enviado">
      <div className="pedido-enviado__icon-wrapper" aria-hidden="true">
        <svg
          className="pedido-enviado__icon"
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>

      <h3 ref={tituloRef} tabIndex={-1} className="pedido-enviado__title">
        Pedido enviado!
      </h3>

      <p className="pedido-enviado__message">
        Sua solicitação foi registrada e o técnico de laboratório analisará o pedido em breve.
      </p>

      <div className="pedido-enviado__summary-box">
        <div className="pedido-enviado__code-block">
          <span className="pedido-enviado__code-label">Código do agendamento</span>
          <code className="pedido-enviado__code-value">{codigoExibido}</code>
        </div>

        <span className="pedido-enviado__status-chip">{statusLabel}</span>
      </div>

      <div className="pedido-enviado__actions">
        <Button variant="outline" onClick={onAgendarOutro}>
          Agendar outro
        </Button>
        <Button variant="primary" onClick={onVerMeusLaboratorios}>
          Ver meus laboratórios
        </Button>
      </div>
    </div>
  );
}
