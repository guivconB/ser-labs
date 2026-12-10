import { useEffect, useMemo, useState } from 'react';
import { getAreas } from '@/entities/area';
import { getLaboratorio, getLaboratorios } from '@/entities/laboratorio';
import { fracionar } from '@/entities/reserva';
import { FileUpload } from '@/shared/ui/FileUpload';
import { SelectField, TextField } from '@/shared/ui/Field';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { ErrorState, LoadingState } from '@/shared/ui/State';
import './PassoLaboratorio.css';

export function PassoLaboratorio({ rascunho, onChange, dispatch, erros }) {
  const [areas, setAreas] = useState([]);
  const [laboratorios, setLaboratorios] = useState([]);
  const [loadingAreas, setLoadingAreas] = useState(true);
  const [loadingLabs, setLoadingLabs] = useState(false);
  const [error, setError] = useState(null);

  // Inicializa área a partir do rascunho ou default 'SAUDE'
  const areaCodigoInicial = rascunho?.area?.codigo || rascunho?.laboratorio?.area_codigo || 'SAUDE';
  const [areaCodigo, setAreaCodigo] = useState(areaCodigoInicial);
  const [prevCodigo, setPrevCodigo] = useState(rascunho?.area?.codigo);

  if (rascunho?.area?.codigo && rascunho.area.codigo !== prevCodigo) {
    setPrevCodigo(rascunho.area.codigo);
    setAreaCodigo(rascunho.area.codigo);
  }

  useEffect(() => {
    let ativo = true;
    getAreas()
      .then((data) => {
        if (!ativo) return;
        const lista = Array.isArray(data) ? data : [];
        setAreas(lista);
        setLoadingAreas(false);
      })
      .catch((err) => {
        if (!ativo) return;
        setError(err?.message || 'Não foi possível carregar as áreas.');
        setLoadingAreas(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const areaAtual = useMemo(() => {
    return areas.find((a) => a.codigo === areaCodigo) || rascunho?.area || null;
  }, [areas, areaCodigo, rascunho?.area]);

  // O backend filtra laboratórios por area_id (não por código): o id vem da lista de áreas.
  const areaIdAtual = areaAtual?.id ?? null;

  useEffect(() => {
    if (areaIdAtual === null) return undefined;
    let ativo = true;
    getLaboratorios({ area_id: areaIdAtual, ativo: true })
      .then((data) => {
        if (!ativo) return;
        setLaboratorios(Array.isArray(data) ? data : []);
        setLoadingLabs(false);
      })
      .catch((err) => {
        if (!ativo) return;
        setError(err?.message || 'Não foi possível carregar os laboratórios.');
        setLoadingLabs(false);
      });
    return () => {
      ativo = false;
    };
  }, [areaIdAtual]);

  const opcoesSegmentedArea = useMemo(() => {
    return areas.map((a) => ({
      value: a.codigo,
      label: a.nome,
    }));
  }, [areas]);

  const handleAreaChange = (novoCodigo) => {
    if (novoCodigo === areaCodigo) return;
    setAreaCodigo(novoCodigo);
    setLoadingLabs(true);
    const novaAreaObj = areas.find((a) => a.codigo === novoCodigo) || null;
    if (onChange) {
      onChange({ laboratorio: null, area: novaAreaObj });
    } else {
      dispatch?.({
        type: 'DEFINIR_LABORATORIO',
        laboratorio: null,
        area: novaAreaObj,
      });
    }
  };

  const opcoesLaboratorio = useMemo(() => {
    return laboratorios.map((lab) => ({
      value: String(lab.id),
      label: `${lab.nome} (até ${lab.capacidade} pessoas)`,
    }));
  }, [laboratorios]);

  const handleLaboratorioChange = async (e) => {
    const idStr = e.target.value;
    if (!idStr) {
      if (onChange) {
        onChange({ laboratorio: null, area: areaAtual });
      } else {
        dispatch?.({
          type: 'DEFINIR_LABORATORIO',
          laboratorio: null,
          area: areaAtual,
        });
      }
      return;
    }

    const labEncontrado = laboratorios.find((l) => String(l.id) === idStr);
    let labCompleto = labEncontrado;
    try {
      const detalhes = await getLaboratorio(idStr);
      if (detalhes && !detalhes.error) {
        labCompleto = detalhes;
      }
    } catch {
      // Fallback para os dados básicos carregados
    }

    if (onChange) {
      onChange({ laboratorio: labCompleto, area: areaAtual });
    } else {
      dispatch?.({
        type: 'DEFINIR_LABORATORIO',
        laboratorio: labCompleto,
        area: areaAtual,
      });
    }
  };

  const handlePapChange = (arquivo) => {
    if (onChange) {
      onChange({ pap: arquivo });
    } else {
      dispatch?.({ type: 'DEFINIR_PAP', pap: arquivo });
    }
  };

  const handlePapCodigoChange = (e) => {
    const codigo = e.target.value.slice(0, 30);
    if (onChange) {
      onChange({ pap_codigo: codigo });
    } else {
      dispatch?.({ type: 'DEFINIR_PAP_CODIGO', pap_codigo: codigo });
    }
  };

  if (loadingAreas) {
    return <LoadingState label="Carregando áreas e laboratórios..." count={4} />;
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          setLoadingAreas(true);
          setError(null);
          getAreas()
            .then((data) => {
              setAreas(Array.isArray(data) ? data : []);
              setLoadingAreas(false);
            })
            .catch((err) => {
              setError(err?.message || 'Não foi possível carregar as áreas.');
              setLoadingAreas(false);
            });
        }}
      />
    );
  }

  const labSelecionado = rascunho?.laboratorio;
  const isSaude = areaCodigo === 'SAUDE';
  const qtdAlunosTurma = rascunho?.turma?.qtd_alunos;

  // Avisos amarelos informativos
  const avisoCapacidade =
    labSelecionado && qtdAlunosTurma && qtdAlunosTurma > labSelecionado.capacidade;

  const gruposFracionados =
    isSaude && qtdAlunosTurma && areaAtual ? fracionar(qtdAlunosTurma, areaAtual) : [];
  const avisoFracionamento = isSaude && gruposFracionados.length > 1;

  const arquivoPapAtual =
    rascunho?.pap && typeof rascunho.pap === 'object' && 'arquivo' in rascunho.pap
      ? rascunho.pap.arquivo
      : rascunho?.pap;

  return (
    <div className="passo-lab">
      {/* 1. Seleção de Área */}
      <div className="passo-lab__field-group">
        <span className="passo-lab__field-label">Área do Laboratório</span>
        <SegmentedControl
          ariaLabel="Área do Laboratório"
          options={opcoesSegmentedArea}
          value={areaCodigo}
          onChange={handleAreaChange}
        />
      </div>

      {/* 2. Seleção de Laboratório */}
      <div className="passo-lab__field-group">
        <span className="passo-lab__field-label">Laboratório</span>
        {loadingLabs ? (
          <LoadingState label="Carregando laboratórios..." count={2} />
        ) : (
          <SelectField
            id="select-lab"
            label="Selecione o laboratório"
            value={labSelecionado?.id ? String(labSelecionado.id) : ''}
            options={opcoesLaboratorio}
            onChange={handleLaboratorioChange}
            error={erros?.laboratorio}
          />
        )}
      </div>

      {/* Avisos informativos */}
      {avisoCapacidade && (
        <div className="passo-lab__alert passo-lab__alert--warning" role="status">
          Sua turma tem {qtdAlunosTurma} alunos e este laboratório comporta até{' '}
          {labSelecionado.capacidade} pessoas.
        </div>
      )}

      {avisoFracionamento && (
        <div className="passo-lab__alert passo-lab__alert--warning" role="status">
          Sua turma será dividida em {gruposFracionados.length} grupos de até{' '}
          {areaAtual?.lotacao_padrao || 35} alunos. Você poderá definir o horário de cada grupo no
          próximo passo.
        </div>
      )}

      {/* 3. Anexo do PAP (Apenas Saúde e após escolher laboratório) */}
      {isSaude && labSelecionado && (
        <div className="passo-lab__pap-section">
          <div className="passo-lab__field-group">
            <FileUpload
              label="PAP (Procedimento de Aula Prática) (opcional)"
              maxSizeBytes={5 * 1024 * 1024}
              value={arquivoPapAtual}
              onChange={handlePapChange}
              error={erros?.pap}
              hint="Formatos aceitos: PDF, PNG ou JPG até 5 MB"
            />
          </div>

          <div className="passo-lab__field-group">
            <span className="passo-lab__field-label">Código ou título da PAP (opcional)</span>
            <TextField
              id="input-pap-codigo"
              label="Código ou título da PAP"
              placeholder="Ex.: PAP-04 ou Aula 3 de Farmacologia"
              maxLength={30}
              value={rascunho?.pap_codigo || ''}
              onChange={handlePapCodigoChange}
            />
          </div>
        </div>
      )}
    </div>
  );
}
