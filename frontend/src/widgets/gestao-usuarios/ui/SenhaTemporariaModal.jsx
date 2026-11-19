import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

export function SenhaTemporariaModal({ open, onClose, tempPassword, email }) {
  const toast = useToast();
  const [copiado, setCopiado] = useState(false);
  const [prevTempPassword, setPrevTempPassword] = useState(tempPassword);
  const [prevOpen, setPrevOpen] = useState(open);
  const timeoutRef = useRef(null);

  // Zera o estado 'copiado' durante a renderização se o modal abrir ou a senha mudar
  if (tempPassword !== prevTempPassword || open !== prevOpen) {
    setPrevTempPassword(tempPassword);
    setPrevOpen(open);
    if (open) {
      setCopiado(false);
    }
  }

  // Garante limpeza do timer ao desmontar ou trocar de senha/abertura
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [open, tempPassword]);

  async function handleCopiar() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(tempPassword);
        setCopiado(true);
        toast.success('Senha copiada para a área de transferência!');

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          setCopiado(false);
          timeoutRef.current = null;
        }, 2500);
      } else {
        toast.info('Copie o texto manualmente.');
      }
    } catch {
      toast.info('Copie o texto manualmente.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Conta criada com sucesso"
      size="sm"
      footer={
        <div className="gestao-usuarios__modal-actions">
          <Button variant="primary" onClick={onClose}>
            Entendido, fechar
          </Button>
        </div>
      }
    >
      <div className="gestao-usuarios__temp-password-body">
        <div className="gestao-usuarios__temp-warning" role="alert">
          <strong>Atenção:</strong> esta senha temporária só é exibida{' '}
          <strong>uma única vez</strong>. Copie-a agora e entregue ao usuário de forma segura.
        </div>

        {email && (
          <p className="gestao-usuarios__temp-email">
            Usuário: <strong>{email}</strong>
          </p>
        )}

        <div className="gestao-usuarios__temp-code-wrapper">
          <code className="gestao-usuarios__temp-code" aria-label="Senha temporária">
            {tempPassword}
          </code>
          <Button type="button" variant="outline" size="sm" onClick={handleCopiar}>
            {copiado ? 'Copiada!' : 'Copiar senha'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
