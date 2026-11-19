import { useEffect, useRef, useState } from 'react';
import {
  AREA_LABEL,
  LIMITES_LABORATORIO,
  atualizarLaboratorio,
  criarLaboratorio,
  interpretarErroDoBackend,
  removerFotoLaboratorio,
  uploadFotoLaboratorio,
  validarLaboratorio,
} from '@/entities/laboratorio';
import { Button } from '@/shared/ui/Button';
import { SelectField, TextArea, TextField } from '@/shared/ui/Field';
import { FileUpload } from '@/shared/ui/FileUpload';
import { Modal } from '@/shared/ui/Modal';
import { useToast } from '@/shared/ui/Toast';

const MENSAGEM_AREAS_INDISPONIVEIS =
  'Não foi possível carregar as áreas. Feche e abra o cadastro de novo.';

// Mesmo nome de área dos cards e dos filtros (AREA_LABEL); area.nome é só o plano B
function montarOpcoesArea(areas) {
  return areas.map((area) => ({
    value: String(area.id),
    label: AREA_LABEL[area.codigo] ?? area.nome,
  }));
}

function LaboratorioFormContent({
  laboratorio,
  areas,
  areasErro,
  nomeRef,
  areaRef,
  onClose,
  onSuccess,
  loading,
  setLoading,
}) {
  const toast = useToast();
  const alertRef = useRef(null);
  const formRef = useRef(null);
  const isEdit = Boolean(laboratorio);

  const [areaId, setAreaId] = useState('');
  const [nome, setNome] = useState(laboratorio?.nome ?? '');
  const [capacidade, setCapacidade] = useState(
    laboratorio?.capacidade != null ? String(laboratorio.capacidade) : '',
  );
  const [localizacao, setLocalizacao] = useState(laboratorio?.localizacao ?? '');
  const [descricao, setDescricao] = useState(laboratorio?.descricao ?? '');
  const [arquivoFoto, setArquivoFoto] = useState(null);
  const [removerFoto, setRemoverFoto] = useState(false);

  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState(null);
  // Sobe a cada envio recusado (no cliente ou pelo backend) para o foco ir ao campo com erro,
  // já com os campos reabilitados
  const [tentativasInvalidas, setTentativasInvalidas] = useState(0);

  useEffect(() => {
    if (erroGeral) alertRef.current?.focus();
  }, [erroGeral]);

  useEffect(() => {
    if (tentativasInvalidas > 0) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    }
  }, [tentativasInvalidas]);

  // Erro de um campo some assim que a pessoa volta a digitar nele
  function limparErro(campo) {
    setErros((atual) => (atual[campo] ? { ...atual, [campo]: undefined } : atual));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErroGeral(null);

    const { erros: errosDoForm, dados } = validarLaboratorio(
      { areaId, nome, capacidade, localizacao, descricao },
      { exigeArea: !isEdit },
    );
    setErros(errosDoForm);

    if (!dados) {
      setTentativasInvalidas((n) => n + 1);
      return;
    }

    setLoading(true);
    try {
      let salvo = isEdit
        ? await atualizarLaboratorio(laboratorio.id, dados)
        : await criarLaboratorio(dados);

      if (arquivoFoto) {
        salvo = await uploadFotoLaboratorio(salvo.id, arquivoFoto);
      } else if (isEdit && removerFoto && laboratorio?.foto_url) {
        salvo = await removerFotoLaboratorio(salvo.id);
      }

      toast.success(
        isEdit ? 'Laboratório atualizado com sucesso!' : 'Laboratório criado com sucesso!',
      );
      onSuccess?.(salvo);
      onClose?.();
    } catch (error) {
      const { campo, mensagem } = interpretarErroDoBackend(error);
      if (campo === 'geral') {
        setErroGeral(mensagem);
      } else {
        setErros({ [campo]: mensagem });
        setTentativasInvalidas((n) => n + 1);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      id="form-laboratorio"
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="grade-laboratorios__form"
    >
      {erroGeral && (
        <div ref={alertRef} tabIndex={-1} className="grade-laboratorios__form-alert" role="alert">
          {erroGeral}
        </div>
      )}

      {isEdit ? (
        <p className="grade-laboratorios__form-area">
          Área: <strong>{AREA_LABEL[laboratorio.area_codigo] ?? laboratorio.area_codigo}</strong>
          <span className="grade-laboratorios__form-hint">
            A área não pode ser alterada depois do cadastro.
          </span>
        </p>
      ) : (
        <SelectField
          id="laboratorio-area"
          ref={areaRef}
          label="Área do laboratório"
          options={montarOpcoesArea(areas)}
          value={areaId}
          onChange={(e) => {
            setAreaId(e.target.value);
            limparErro('areaId');
          }}
          error={erros.areaId ?? (areasErro ? MENSAGEM_AREAS_INDISPONIVEIS : undefined)}
          disabled={loading || areasErro}
          required
        />
      )}

      <TextField
        id="laboratorio-nome"
        ref={nomeRef}
        label="Nome do laboratório"
        value={nome}
        onChange={(e) => {
          setNome(e.target.value);
          limparErro('nome');
        }}
        error={erros.nome}
        maxLength={LIMITES_LABORATORIO.nome}
        disabled={loading}
        required
      />

      <TextField
        id="laboratorio-capacidade"
        label="Capacidade (número de alunos)"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={capacidade}
        onChange={(e) => {
          setCapacidade(e.target.value);
          limparErro('capacidade');
        }}
        error={erros.capacidade}
        maxLength={String(LIMITES_LABORATORIO.capacidadeMax).length}
        disabled={loading}
        required
      />

      <TextField
        id="laboratorio-localizacao"
        label="Local (ex.: Bloco B, sala 204)"
        value={localizacao}
        onChange={(e) => {
          setLocalizacao(e.target.value);
          limparErro('localizacao');
        }}
        error={erros.localizacao}
        maxLength={LIMITES_LABORATORIO.localizacao}
        disabled={loading}
      />

      <TextArea
        id="laboratorio-descricao"
        label="Descrição (opcional)"
        rows={4}
        value={descricao}
        onChange={(e) => {
          setDescricao(e.target.value);
          limparErro('descricao');
        }}
        error={erros.descricao}
        maxLength={LIMITES_LABORATORIO.descricao}
        showCount
        disabled={loading}
      />

      <div className="grade-laboratorios__foto-campo">
        {isEdit && laboratorio?.foto_url && !arquivoFoto && !removerFoto && (
          <div className="grade-laboratorios__foto-atual">
            <img
              src={laboratorio.foto_url}
              alt={`Foto atual de ${laboratorio.nome}`}
              className="grade-laboratorios__foto-preview"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRemoverFoto(true)}
              disabled={loading}
            >
              Remover foto atual
            </Button>
          </div>
        )}
        <FileUpload
          id="laboratorio-foto"
          label="Foto do laboratório (opcional)"
          accept={['image/jpeg', 'image/png', 'image/webp']}
          value={arquivoFoto}
          onChange={(arquivo) => {
            setArquivoFoto(arquivo);
            if (arquivo) setRemoverFoto(false);
          }}
          hint="JPG, PNG ou WEBP até 5 MB. Exibida no wizard de agendamento."
          disabled={loading}
        />
      </div>
    </form>
  );
}

// Modal de cadastro (laboratorio = null) e de edição de um laboratório.
// onSuccess recebe o laboratório salvo; quem abre o modal recarrega a lista.
export function LaboratorioModal({
  open,
  onClose,
  laboratorio = null,
  areas = [],
  areasErro = false,
  onSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const nomeRef = useRef(null);
  const areaRef = useRef(null);
  const isEdit = Boolean(laboratorio);

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={isEdit ? 'Editar laboratório' : 'Novo laboratório'}
      size="md"
      closeOnBackdrop={!loading}
      initialFocusRef={isEdit || areasErro ? nomeRef : areaRef}
      footer={
        <div className="grade-laboratorios__modal-actions">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button form="form-laboratorio" type="submit" variant="primary" loading={loading}>
            {isEdit ? 'Salvar alterações' : 'Criar laboratório'}
          </Button>
        </div>
      }
    >
      <LaboratorioFormContent
        key={laboratorio?.id ?? 'novo'}
        laboratorio={laboratorio}
        areas={areas}
        areasErro={areasErro}
        nomeRef={nomeRef}
        areaRef={areaRef}
        onClose={onClose}
        onSuccess={onSuccess}
        loading={loading}
        setLoading={setLoading}
      />
    </Modal>
  );
}
