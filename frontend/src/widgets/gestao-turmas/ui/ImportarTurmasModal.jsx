import { useState } from 'react';
import { importTurmasCsv } from '@/entities/turma';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';

function parseCsvPreview(text, maxRows = 10) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [], total: 0 };

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const splitLine = (line) => line.split(delimiter).map((cell) => cell.trim());

  const headers = splitLine(lines[0]);
  const dataLines = lines.slice(1);
  const rows = dataLines.slice(0, maxRows).map(splitLine);
  return { headers, rows, total: dataLines.length };
}

export function ImportarTurmasModal({ open, onClose, onSuccess }) {
  const [arquivo, setArquivo] = useState(null);
  const [preview, setPreview] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);
  const [resultado, setResultado] = useState(null);

  const resetar = () => {
    setArquivo(null);
    setPreview(null);
    setErro(null);
    setResultado(null);
  };

  const handleClose = () => {
    if (enviando) return;
    resetar();
    onClose?.();
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0] || null;
    setErro(null);
    setResultado(null);
    setArquivo(file);

    if (!file) {
      setPreview(null);
      return;
    }

    try {
      const content = typeof file.text === 'function' ? await file.text() : '';
      const parsed = parseCsvPreview(content);
      setPreview(parsed);
    } catch {
      setPreview(null);
    }
  };

  const handleConfirmar = async () => {
    if (!arquivo) {
      setErro('Selecione um arquivo CSV para importar.');
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      const res = await importTurmasCsv(arquivo);
      setResultado(res);
      if (res?.criados > 0) {
        onSuccess?.(res);
      }
    } catch (err) {
      setErro(err?.message || 'Não foi possível importar o arquivo CSV.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Importar turmas via CSV" size="lg">
      <div className="importar-turmas">
        <p className="importar-turmas__hint">
          Colunas aceitas: <code>curso</code>, <code>turma</code>, <code>qtd_alunos</code>,{' '}
          <code>docente_email</code> (ou <code>docente_id</code>), além de <code>disciplina</code>,{' '}
          <code>periodo</code>, <code>turno</code>, <code>lider</code>, <code>modalidade</code>,{' '}
          <code>horario</code> e <code>dias_semana</code>.
        </p>

        <div className="importar-turmas__input-wrap">
          <label htmlFor="csv-turmas-input" className="importar-turmas__label">
            Arquivo CSV
          </label>
          <input
            id="csv-turmas-input"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            disabled={enviando}
          />
        </div>

        {erro && (
          <div className="importar-turmas__erro" role="alert">
            {erro}
          </div>
        )}

        {preview && preview.headers.length > 0 && !resultado && (
          <div className="importar-turmas__preview">
            <p className="importar-turmas__preview-title">
              Prévia ({preview.total} {preview.total === 1 ? 'linha' : 'linhas'} encontradas
              {preview.total > preview.rows.length ? `, exibindo ${preview.rows.length}` : ''}):
            </p>
            <div className="importar-turmas__table-wrap">
              <table className="importar-turmas__table">
                <thead>
                  <tr>
                    {preview.headers.map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((cols, rIdx) => (
                    <tr key={rIdx}>
                      {preview.headers.map((_, cIdx) => (
                        <td key={cIdx}>{cols[cIdx] ?? ''}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {resultado && (
          <div className="importar-turmas__resultado" role="status">
            <p>
              <strong>{resultado.criados ?? 0}</strong> turma(s) importada(s) com sucesso.
            </p>
            {Array.isArray(resultado.erros) && resultado.erros.length > 0 && (
              <ul className="importar-turmas__erros-lista">
                {resultado.erros.map((item, idx) => (
                  <li key={idx}>
                    Linha {item.linha}: {item.motivo}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="importar-turmas__actions">
          <Button variant="ghost" onClick={handleClose} disabled={enviando}>
            {resultado ? 'Fechar' : 'Cancelar'}
          </Button>
          {!resultado && (
            <Button
              variant="primary"
              onClick={handleConfirmar}
              loading={enviando}
              disabled={!arquivo}
            >
              Confirmar importação
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
