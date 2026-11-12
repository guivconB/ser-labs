import { useState } from 'react';
import {
  atualizarLaboratorio,
  criarLaboratorio,
  excluirLaboratorio,
  FILTROS_DE_AREA,
} from '@/entities/laboratorio';
import { PERFIS } from '@/entities/user';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Modal } from '@/shared/ui/Modal';
import { SelectField, TextArea, TextField } from '@/shared/ui/Field';
import { Switch } from '@/shared/ui/Switch';
import { useToast } from '@/shared/ui/Toast';

const EMPTY_FORM = {
  area_codigo: 'SAUDE',
  nome: '',
  capacidade: '',
  localizacao: '',
  descricao: '',
  ativo: true,
};

export function LaboratorioModal({ open, laboratorio, perfil, onClose, onSaved, onDeleted }) {
  const toast = useToast();
  const [form, setForm] = useState(() =>
    laboratorio
      ? {
          area_codigo: laboratorio.area_codigo,
          nome: laboratorio.nome ?? '',
          capacidade: String(laboratorio.capacidade ?? ''),
          localizacao: laboratorio.localizacao ?? '',
          descricao: laboratorio.descricao ?? '',
          ativo: laboratorio.ativo !== false,
        }
      : EMPTY_FORM,
  );
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');
    if (!form.nome.trim() || Number(form.capacidade) <= 0) {
      setErro('Informe um nome e uma capacidade maior que zero.');
      return;
    }
    if (form.descricao.length > 2000) {
      setErro('A descrição deve ter no máximo 2000 caracteres.');
      return;
    }
    setSalvando(true);
    try {
      const payload = { ...form, capacidade: Number(form.capacidade) };
      const resultado = laboratorio
        ? await atualizarLaboratorio(laboratorio.id, payload)
        : await criarLaboratorio(payload);
      toast.success(
        laboratorio ? 'Laboratório atualizado com sucesso!' : 'Laboratório criado com sucesso!',
      );
      onSaved(resultado);
      onClose();
    } catch (error) {
      setErro(error?.message || 'Não foi possível salvar o laboratório.');
      toast.error(error?.message || 'Não foi possível salvar o laboratório.');
    } finally {
      setSalvando(false);
    }
  }

  async function handleDelete() {
    if (!laboratorio) return;
    setExcluindo(true);
    try {
      await excluirLaboratorio(laboratorio.id);
      toast.success('Laboratório excluído com sucesso!');
      setConfirmarExclusao(false);
      onDeleted(laboratorio.id);
      onClose();
    } catch (error) {
      toast.error(error?.message || 'Não foi possível excluir o laboratório.');
    } finally {
      setExcluindo(false);
    }
  }

  const podeExcluir = perfil === PERFIS.COORDENACAO && Boolean(laboratorio);

  return (
    <>
      <Modal
        open={open}
        onClose={salvando || excluindo ? undefined : onClose}
        title={laboratorio ? 'Editar laboratório' : 'Novo laboratório'}
        size="md"
        footer={
          <div className="laboratorio-modal__actions">
            {podeExcluir && (
              <Button
                variant="danger"
                onClick={() => setConfirmarExclusao(true)}
                disabled={salvando || excluindo}
              >
                Excluir Laboratório
              </Button>
            )}
            <Button variant="outline" onClick={onClose} disabled={salvando || excluindo}>
              Cancelar
            </Button>
            <Button type="submit" form="laboratorio-form" loading={salvando}>
              Salvar
            </Button>
          </div>
        }
      >
        <form id="laboratorio-form" onSubmit={handleSubmit} className="laboratorio-modal__form">
          {erro && (
            <p role="alert" className="ui-field__error">
              {erro}
            </p>
          )}
          <SelectField
            label="Área"
            options={FILTROS_DE_AREA.filter((option) => option.value !== 'TODAS')}
            value={form.area_codigo}
            onChange={(event) => change('area_codigo', event.target.value)}
            disabled={Boolean(laboratorio)}
          />
          <TextField
            label="Nome"
            value={form.nome}
            onChange={(event) => change('nome', event.target.value)}
            required
          />
          <TextField
            label="Capacidade"
            type="number"
            min="1"
            value={form.capacidade}
            onChange={(event) => change('capacidade', event.target.value)}
            required
          />
          <TextField
            label="Localização"
            value={form.localizacao}
            onChange={(event) => change('localizacao', event.target.value)}
          />
          <TextArea
            label="Descrição"
            value={form.descricao}
            onChange={(event) => change('descricao', event.target.value)}
            maxLength={2000}
            showCount
            rows={5}
          />
          <Switch
            label="Laboratório ativo"
            checked={form.ativo}
            onChange={(value) => change('ativo', value)}
          />
        </form>
      </Modal>
      <ConfirmDialog
        open={confirmarExclusao}
        title="Excluir laboratório"
        message="Tem certeza que deseja excluir este laboratório? Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        loading={excluindo}
        onConfirm={handleDelete}
        onCancel={() => setConfirmarExclusao(false)}
      />
    </>
  );
}
