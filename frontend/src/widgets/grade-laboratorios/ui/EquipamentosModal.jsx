import { useCallback, useEffect, useState } from 'react';
import {
  atualizarEquipamento,
  criarEquipamento,
  getEquipamentosLaboratorio,
  removerEquipamento,
} from '@/entities/laboratorio';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { SelectField, TextArea, TextField } from '@/shared/ui/Field';
import { Modal } from '@/shared/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import './EquipamentosModal.css';

const OPCOES_ESTADO = [
  { value: 'OPERACIONAL', label: 'Operacional' },
  { value: 'EM_MANUTENCAO', label: 'Em manutenção' },
  { value: 'INATIVO', label: 'Inativo' },
];

const LABEL_ESTADO = {
  OPERACIONAL: 'Operacional',
  EM_MANUTENCAO: 'Em manutenção',
  INATIVO: 'Inativo',
};

const MODIFICADOR_ESTADO = {
  OPERACIONAL: 'operacional',
  EM_MANUTENCAO: 'manutencao',
  INATIVO: 'inativo',
};

const FORM_INICIAL = {
  nome: '',
  patrimonio: '',
  quantidade: '1',
  estado: 'OPERACIONAL',
  descricao: '',
};

export function EquipamentosModal({ open, onClose, laboratorio }) {
  const toast = useToast();

  const [equipamentos, setEquipamentos] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [erroLista, setErroLista] = useState(null);

  const [formAberto, setFormAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);
  const [errosForm, setErrosForm] = useState({});
  const [salvando, setSalvando] = useState(false);

  const [paraRemover, setParaRemover] = useState(null);
  const [removendo, setRemovendo] = useState(false);

  const carregarEquipamentos = useCallback(async () => {
    if (!laboratorio?.id) return;
    setCarregando(true);
    setErroLista(null);
    try {
      const lista = await getEquipamentosLaboratorio(laboratorio.id);
      setEquipamentos(lista);
    } catch (error) {
      setErroLista(error?.message || 'Não foi possível carregar os equipamentos.');
    } finally {
      setCarregando(false);
    }
  }, [laboratorio?.id]);

  useEffect(() => {
    if (open && laboratorio?.id) {
      setFormAberto(false);
      setEmEdicao(null);
      setForm(FORM_INICIAL);
      setErrosForm({});
      carregarEquipamentos();
    }
  }, [open, laboratorio?.id, carregarEquipamentos]);

  function abrirNovo() {
    setEmEdicao(null);
    setForm(FORM_INICIAL);
    setErrosForm({});
    setFormAberto(true);
  }

  function abrirEdicao(eq) {
    setEmEdicao(eq);
    setForm({
      nome: eq.nome ?? '',
      patrimonio: eq.patrimonio ?? '',
      quantidade: String(eq.quantidade ?? 1),
      estado: eq.estado ?? 'OPERACIONAL',
      descricao: eq.descricao ?? '',
    });
    setErrosForm({});
    setFormAberto(true);
  }

  function fecharForm() {
    setFormAberto(false);
    setEmEdicao(null);
    setErrosForm({});
  }

  function validar() {
    const next = {};
    if (!form.nome.trim()) next.nome = 'Informe o nome do equipamento.';
    else if (form.nome.trim().length > 120) next.nome = 'Máximo de 120 caracteres.';

    if (form.patrimonio.trim().length > 40) next.patrimonio = 'Máximo de 40 caracteres.';

    const qtd = Number(form.quantidade);
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 65535) {
      next.quantidade = 'Quantidade deve ser um inteiro maior ou igual a 1.';
    }

    setErrosForm(next);
    return Object.keys(next).length === 0;
  }

  async function handleSalvar(e) {
    e.preventDefault();
    if (!validar()) return;

    const payload = {
      nome: form.nome.trim(),
      patrimonio: form.patrimonio.trim() || null,
      quantidade: Number(form.quantidade),
      estado: form.estado,
      descricao: form.descricao.trim() || null,
    };

    setSalvando(true);
    try {
      if (emEdicao) {
        await atualizarEquipamento(emEdicao.id, payload);
        toast.success('Equipamento atualizado com sucesso!');
      } else {
        await criarEquipamento(laboratorio.id, payload);
        toast.success('Equipamento cadastrado com sucesso!');
      }
      fecharForm();
      await carregarEquipamentos();
    } catch (error) {
      if (error?.status === 409) {
        setErrosForm((prev) => ({
          ...prev,
          patrimonio: error.message || 'Patrimônio já cadastrado.',
        }));
      } else {
        toast.error(error?.message || 'Não foi possível salvar o equipamento.');
      }
    } finally {
      setSalvando(false);
    }
  }

  async function handleConfirmarRemocao() {
    if (!paraRemover) return;
    setRemovendo(true);
    try {
      const res = await removerEquipamento(paraRemover.id);
      toast.success(res?.message || 'Equipamento removido com sucesso!');
      setParaRemover(null);
      await carregarEquipamentos();
    } catch (error) {
      setParaRemover(null);
      toast.error(error?.message || 'Não foi possível remover o equipamento.');
    } finally {
      setRemovendo(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={laboratorio ? `Equipamentos — ${laboratorio.nome}` : 'Equipamentos'}
        size="lg"
      >
        <div className="equip-modal">
          <div className="equip-modal__topo">
            <p className="equip-modal__subtitulo">
              Gerencie o inventário de equipamentos, patrimônio e estado de conservação.
            </p>
            {!formAberto && (
              <Button variant="primary" size="sm" onClick={abrirNovo}>
                + Novo equipamento
              </Button>
            )}
          </div>

          {formAberto && (
            <form className="equip-modal__form" onSubmit={handleSalvar} noValidate>
              <h3 className="equip-modal__form-titulo">
                {emEdicao ? 'Editar equipamento' : 'Novo equipamento'}
              </h3>

              <div className="equip-modal__grid">
                <TextField
                  id="equip-nome"
                  label="Nome *"
                  value={form.nome}
                  onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                  error={errosForm.nome}
                  disabled={salvando}
                  placeholder="Ex.: Microscópio Óptico"
                />
                <TextField
                  id="equip-patrimonio"
                  label="Patrimônio"
                  value={form.patrimonio}
                  onChange={(e) => setForm((p) => ({ ...p, patrimonio: e.target.value }))}
                  error={errosForm.patrimonio}
                  disabled={salvando}
                  placeholder="Ex.: PAT-00123"
                />
                <TextField
                  id="equip-quantidade"
                  label="Quantidade *"
                  type="number"
                  min={1}
                  value={form.quantidade}
                  onChange={(e) => setForm((p) => ({ ...p, quantidade: e.target.value }))}
                  error={errosForm.quantidade}
                  disabled={salvando}
                />
                <SelectField
                  id="equip-estado"
                  label="Estado *"
                  value={form.estado}
                  onChange={(e) => setForm((p) => ({ ...p, estado: e.target.value }))}
                  options={OPCOES_ESTADO}
                  disabled={salvando}
                />
              </div>

              <TextArea
                id="equip-descricao"
                label="Descrição"
                rows={2}
                value={form.descricao}
                onChange={(e) => setForm((p) => ({ ...p, descricao: e.target.value }))}
                disabled={salvando}
                placeholder="Detalhes técnicos ou observações..."
              />

              <div className="equip-modal__form-acoes">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={fecharForm}
                  disabled={salvando}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={salvando}>
                  {salvando ? 'Salvando...' : emEdicao ? 'Salvar alterações' : 'Cadastrar'}
                </Button>
              </div>
            </form>
          )}

          {erroLista && (
            <ErrorState
              title="Erro ao carregar equipamentos"
              message={erroLista}
              onRetry={carregarEquipamentos}
            />
          )}

          {carregando && <LoadingState label="Carregando equipamentos..." count={3} />}

          {!carregando && !erroLista && equipamentos.length === 0 && (
            <EmptyState title="Nenhum equipamento cadastrado">
              Use o botão &quot;+ Novo equipamento&quot; para adicionar o primeiro item deste
              laboratório.
            </EmptyState>
          )}

          {!carregando && !erroLista && equipamentos.length > 0 && (
            <div className="equip-modal__tabela-wrap">
              <table className="equip-modal__tabela">
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">Patrimônio</th>
                    <th scope="col">Qtd.</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {equipamentos.map((eq) => (
                    <tr key={eq.id}>
                      <td>
                        <strong>{eq.nome}</strong>
                        {eq.descricao && <p className="equip-modal__desc">{eq.descricao}</p>}
                      </td>
                      <td>{eq.patrimonio || '—'}</td>
                      <td>{eq.quantidade}</td>
                      <td>
                        <span
                          className={`equip-modal__badge equip-modal__badge--${
                            MODIFICADOR_ESTADO[eq.estado] ?? 'operacional'
                          }`}
                        >
                          {LABEL_ESTADO[eq.estado] ?? eq.estado}
                        </span>
                      </td>
                      <td>
                        <div className="equip-modal__acoes">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => abrirEdicao(eq)}
                            aria-label={`Editar ${eq.nome}`}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setParaRemover(eq)}
                            aria-label={`Remover ${eq.nome}`}
                          >
                            Remover
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(paraRemover)}
        title="Remover equipamento"
        message={
          paraRemover
            ? `Deseja remover "${paraRemover.nome}"? Se houver ocorrências registradas, ele será marcado como Inativo.`
            : ''
        }
        confirmLabel="Remover"
        variant="danger"
        loading={removendo}
        onConfirm={handleConfirmarRemocao}
        onCancel={() => setParaRemover(null)}
      />
    </>
  );
}
