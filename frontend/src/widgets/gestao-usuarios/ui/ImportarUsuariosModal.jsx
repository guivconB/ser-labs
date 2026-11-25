import { useRef, useState } from 'react';
import { importUsersCsv } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

export function ImportarUsuariosModal({ open, onClose, onSuccess }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [arquivo, setArquivo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState(null);
  const [resultado, setResultado] = useState(null);

  function limparEstado() {
    setArquivo(null);
    setErroEnvio(null);
    setResultado(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  function handleFechar() {
    if (enviando) return;
    limparEstado();
    onClose?.();
  }

  function handleArquivoChange(event) {
    const file = event.target.files?.[0] ?? null;
    setArquivo(file);
    setErroEnvio(null);
    setResultado(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!arquivo || enviando) return;

    setEnviando(true);
    setErroEnvio(null);
    try {
      const resp = await importUsersCsv(arquivo);
      const criados = Number(resp?.criados ?? 0);
      const erros = Array.isArray(resp?.erros) ? resp.erros : [];
      setResultado({ criados, erros });

      if (criados > 0) {
        toast.success(`${criados} usuário(s) importado(s) com sucesso!`);
        onSuccess?.();
      } else if (erros.length > 0) {
        toast.info('Importação concluída com erros nas linhas.');
      }
    } catch (error) {
      const mensagem = error?.message || 'Não foi possível importar o arquivo CSV.';
      setErroEnvio(mensagem);
      toast.error(mensagem);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleFechar}
      title="Importar usuários via CSV"
      size="md"
      footer={
        <div className="importar-usuarios__footer">
          <Button type="button" variant="secondary" onClick={handleFechar} disabled={enviando}>
            Fechar
          </Button>
          <Button
            type="submit"
            form="form-importar-usuarios"
            variant="primary"
            loading={enviando}
            disabled={!arquivo}
          >
            Importar
          </Button>
        </div>
      }
    >
      <form id="form-importar-usuarios" className="importar-usuarios" onSubmit={handleSubmit}>
        <p className="importar-usuarios__instrucao">
          Envie um arquivo <code>.csv</code> com cabeçalho:{' '}
          <code>nome,email,perfil,matricula,area_id,turno,curso_vinculado,setor</code>. Contas
          criadas nascem com senha temporária obrigatória no primeiro acesso.
        </p>

        <div className="importar-usuarios__campo">
          <label htmlFor="csv-usuarios-input" className="importar-usuarios__label">
            Arquivo CSV
          </label>
          <input
            id="csv-usuarios-input"
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="importar-usuarios__input"
            onChange={handleArquivoChange}
            disabled={enviando}
          />
        </div>

        {erroEnvio && (
          <div className="importar-usuarios__erro" role="alert">
            {erroEnvio}
          </div>
        )}

        {resultado && (
          <div className="importar-usuarios__resumo" role="status" aria-live="polite">
            <p className="importar-usuarios__resumo-titulo">
              <strong>{resultado.criados}</strong> usuário(s) criado(s) ·{' '}
              <strong>{resultado.erros.length}</strong> erro(s)
            </p>
            {resultado.erros.length > 0 && (
              <ul className="importar-usuarios__lista-erros" aria-label="Erros da importação">
                {resultado.erros.map((item, idx) => (
                  <li key={`${item.linha}-${idx}`}>
                    <strong>Linha {item.linha}:</strong> {item.motivo}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
