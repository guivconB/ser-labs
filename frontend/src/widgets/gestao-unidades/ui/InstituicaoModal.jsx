import { useState } from 'react';
import { createInstituicao, updateInstituicao } from '@/entities/unidade';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

export function InstituicaoModal({ instituicao, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(instituicao?.id);

  const [codigo, setCodigo] = useState(instituicao?.codigo ?? '');
  const [nome, setNome] = useState(instituicao?.nome ?? '');
  const [cnpj, setCnpj] = useState(instituicao?.cnpj ?? '');
  const [dominioEmail, setDominioEmail] = useState(instituicao?.dominio_email ?? '');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErro('');

    const payload = {
      codigo: codigo.trim().toUpperCase(),
      nome: nome.trim(),
      cnpj: cnpj.trim() || null,
      dominio_email: dominioEmail.trim().toLowerCase() || null,
    };

    if (!payload.codigo || !payload.nome) {
      setErro('Preencha código e nome da instituição.');
      return;
    }

    setSalvando(true);
    try {
      const saved = isEdit
        ? await updateInstituicao(instituicao.id, payload)
        : await createInstituicao(payload);
      toast.success(
        isEdit ? 'Instituição atualizada com sucesso.' : 'Instituição criada com sucesso.',
      );
      onSaved(saved);
    } catch (err) {
      setErro(err?.message || 'Não foi possível salvar a instituição.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal open title={isEdit ? 'Editar instituição' : 'Nova instituição'} onClose={onClose}>
      <form className="gestao-unidades__form" onSubmit={handleSubmit}>
        {erro && (
          <p className="gestao-unidades__form-erro" role="alert">
            {erro}
          </p>
        )}

        <label className="gestao-unidades__campo">
          <span>Código</span>
          <input
            type="text"
            maxLength={30}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            placeholder="Ex.: SER"
            required
          />
        </label>

        <label className="gestao-unidades__campo">
          <span>Nome</span>
          <input
            type="text"
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Ser Educacional / UNINASSAU"
            required
          />
        </label>

        <label className="gestao-unidades__campo">
          <span>CNPJ (opcional)</span>
          <input
            type="text"
            maxLength={18}
            value={cnpj}
            onChange={(e) => setCnpj(e.target.value)}
            placeholder="00.000.000/0001-00"
          />
        </label>

        <label className="gestao-unidades__campo">
          <span>Domínio de e-mail institucional (opcional)</span>
          <input
            type="text"
            maxLength={120}
            value={dominioEmail}
            onChange={(e) => setDominioEmail(e.target.value)}
            placeholder="Ex.: serlabs.edu.br"
          />
        </label>

        <div className="gestao-unidades__modal-acoes">
          <Button type="button" variant="secondary" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button type="submit" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
