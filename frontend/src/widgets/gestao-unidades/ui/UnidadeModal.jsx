import { useState } from 'react';
import { createUnidade, updateUnidade } from '@/entities/unidade';
import { Button } from '@/shared/ui/Button';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

const TIMEZONES_BRASIL = [
  'America/Maceio',
  'America/Sao_Paulo',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Manaus',
  'America/Belem',
  'America/Cuiaba',
  'America/Porto_Velho',
  'America/Rio_Branco',
  'America/Noronha',
];

export function UnidadeModal({ unidade, instituicoes, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(unidade?.id);

  const [instituicaoId, setInstituicaoId] = useState(
    String(unidade?.instituicao_id ?? instituicoes?.[0]?.id ?? 1),
  );
  const [codigo, setCodigo] = useState(unidade?.codigo ?? '');
  const [nome, setNome] = useState(unidade?.nome ?? '');
  const [cidade, setCidade] = useState(unidade?.cidade ?? '');
  const [uf, setUf] = useState(unidade?.uf ?? '');
  const [timezone, setTimezone] = useState(unidade?.timezone ?? 'America/Maceio');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErro('');

    const payload = {
      instituicao_id: Number(instituicaoId),
      codigo: codigo.trim().toUpperCase(),
      nome: nome.trim(),
      cidade: cidade.trim(),
      uf: uf.trim().toUpperCase(),
      timezone: timezone.trim(),
    };

    if (!payload.codigo || !payload.nome || !payload.cidade || !payload.uf) {
      setErro('Preencha código, nome, cidade e UF.');
      return;
    }

    setSalvando(true);
    try {
      const saved = isEdit
        ? await updateUnidade(unidade.id, payload)
        : await createUnidade(payload);
      toast.success(isEdit ? 'Unidade atualizada com sucesso.' : 'Unidade criada com sucesso.');
      onSaved(saved);
    } catch (err) {
      setErro(err?.message || 'Não foi possível salvar a unidade.');
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Modal open title={isEdit ? 'Editar unidade' : 'Nova unidade'} onClose={onClose}>
      <form className="gestao-unidades__form" onSubmit={handleSubmit}>
        {erro && (
          <p className="gestao-unidades__form-erro" role="alert">
            {erro}
          </p>
        )}

        <label className="gestao-unidades__campo">
          <span>Instituição</span>
          <select
            value={instituicaoId}
            onChange={(e) => setInstituicaoId(e.target.value)}
            disabled={isEdit}
          >
            {(instituicoes ?? []).map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.codigo} — {inst.nome}
              </option>
            ))}
          </select>
        </label>

        <div className="gestao-unidades__linha-dupla">
          <label className="gestao-unidades__campo">
            <span>Código</span>
            <input
              type="text"
              maxLength={30}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              placeholder="Ex.: AJU"
              required
            />
          </label>

          <label className="gestao-unidades__campo">
            <span>UF</span>
            <input
              type="text"
              maxLength={2}
              value={uf}
              onChange={(e) => setUf(e.target.value.toUpperCase())}
              placeholder="Ex.: SE"
              required
            />
          </label>
        </div>

        <label className="gestao-unidades__campo">
          <span>Nome da unidade</span>
          <input
            type="text"
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Unidade Aracaju"
            required
          />
        </label>

        <label className="gestao-unidades__campo">
          <span>Cidade</span>
          <input
            type="text"
            maxLength={80}
            value={cidade}
            onChange={(e) => setCidade(e.target.value)}
            placeholder="Ex.: Aracaju"
            required
          />
        </label>

        <label className="gestao-unidades__campo">
          <span>Fuso horário (IANA)</span>
          <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {TIMEZONES_BRASIL.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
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
