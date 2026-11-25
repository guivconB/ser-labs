import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAreas } from '@/entities/area';
import {
  FILTROS_DE_AREA,
  FILTRO_TODAS_AS_AREAS,
  LaboratorioCard,
  desativarLaboratorio,
  filtrarPorArea,
  getLaboratorios,
  reativarLaboratorio,
} from '@/entities/laboratorio';
import { PERMISSOES, usePermission } from '@/entities/user';
import { getDashboardLaboratorioPath } from '@/shared/config/routes.js';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import { LaboratorioModal } from './LaboratorioModal.jsx';
import { EquipamentosModal } from './EquipamentosModal.jsx';
import './GradeLaboratorios.css';

const SITUACAO_ATIVOS = 'ATIVOS';

const FILTROS_SITUACAO = [
  { value: SITUACAO_ATIVOS, label: 'Ativos' },
  { value: 'INATIVOS', label: 'Inativos' },
  { value: 'TODOS', label: 'Todos' },
];

// Valor do parâmetro ?ativo= do backend para cada situação
const ATIVO_POR_SITUACAO = { ATIVOS: true, INATIVOS: false, TODOS: 'todos' };

const MENSAGEM_JA_DESATIVADO = 'Este laboratório já estava desativado. A lista foi atualizada.';
const MENSAGEM_JA_ATIVO = 'Este laboratório já estava ativo. A lista foi atualizada.';

// Gestão dos laboratórios: lista com filtros de área e situação, cadastro, edição, desativação
// e reativação. Técnico e Coordenação criam e editam; só a Coordenação desativa e reativa.
export function GradeLaboratorios() {
  const toast = useToast();
  const podeGerenciar = usePermission(PERMISSOES.GERENCIAR_LABORATORIOS);
  const podeExcluir = usePermission(PERMISSOES.EXCLUIR_LABORATORIO);

  // resultado guarda a situação em que a lista foi buscada: ao trocar o filtro, a lista antiga
  // não aparece com o filtro novo; já numa recarga (depois de salvar) ela fica na tela.
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [area, setArea] = useState(FILTRO_TODAS_AS_AREAS);
  const [situacao, setSituacao] = useState(SITUACAO_ATIVOS);

  // Áreas de getAreas(), usadas no cadastro; se falhar, só o cadastro avisa
  const [areas, setAreas] = useState([]);
  const [areasErro, setAreasErro] = useState(false);

  const [modalAberto, setModalAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState(null);
  const [labEquipamentos, setLabEquipamentos] = useState(null);
  const [paraDesativar, setParaDesativar] = useState(null);
  const [paraReativar, setParaReativar] = useState(null);
  const [processando, setProcessando] = useState(false);

  const listaRef = useRef(null);
  const focarListaRef = useRef(false);

  useEffect(() => {
    let cancelado = false;

    getAreas()
      .then((lista) => {
        if (cancelado) return;
        if (Array.isArray(lista) && lista.length > 0) {
          setAreas(lista);
          setAreasErro(false);
        } else {
          setAreasErro(true);
        }
      })
      .catch(() => {
        if (!cancelado) setAreasErro(true);
      });

    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    let ativo = true;

    getLaboratorios({ ativo: ATIVO_POR_SITUACAO[situacao] })
      .then((lista) => {
        if (!ativo) return;
        setResultado({ situacao, lista });
        setErro(null);
      })
      .catch((error) => {
        if (!ativo) return;
        setErro(error?.message || 'Não foi possível carregar os laboratórios.');
      });

    return () => {
      ativo = false;
    };
  }, [situacao, tentativa]);

  // Depois de desativar ou reativar, o card some da lista filtrada e o foco se perderia.
  // Quando a lista nova chega, o foco vai para a região da lista.
  useEffect(() => {
    if (!focarListaRef.current || !resultado) return;
    focarListaRef.current = false;
    listaRef.current?.focus();
  }, [resultado]);

  function recarregar() {
    setTentativa((atual) => atual + 1);
  }

  function handleTentarDeNovo() {
    setErro(null);
    recarregar();
  }

  function handleMudarSituacao(nova) {
    setErro(null);
    setSituacao(nova);
  }

  function handleNovo() {
    setEmEdicao(null);
    setModalAberto(true);
  }

  function handleEditar(laboratorio) {
    setEmEdicao(laboratorio);
    setModalAberto(true);
  }

  // 404 aqui quer dizer que outra pessoa já mudou a situação: só atualiza a lista e avisa
  async function executar({ acao, id, sucesso, jaFeito, falha }) {
    setProcessando(true);
    focarListaRef.current = true;
    try {
      await acao(id);
      toast.success(sucesso);
      setParaDesativar(null);
      setParaReativar(null);
      recarregar();
    } catch (error) {
      setParaDesativar(null);
      setParaReativar(null);
      if (error?.status === 404) {
        toast.info(jaFeito);
        recarregar();
      } else {
        focarListaRef.current = false;
        toast.error(error?.message || falha);
      }
    } finally {
      setProcessando(false);
    }
  }

  function handleConfirmarDesativacao() {
    return executar({
      acao: desativarLaboratorio,
      id: paraDesativar.id,
      sucesso: 'Laboratório desativado com sucesso!',
      jaFeito: MENSAGEM_JA_DESATIVADO,
      falha: 'Não foi possível desativar o laboratório. Tente de novo.',
    });
  }

  function handleConfirmarReativacao() {
    return executar({
      acao: reativarLaboratorio,
      id: paraReativar.id,
      sucesso: 'Laboratório reativado com sucesso!',
      jaFeito: MENSAGEM_JA_ATIVO,
      falha: 'Não foi possível reativar o laboratório. Tente de novo.',
    });
  }

  const carregando = !erro && (resultado === null || resultado.situacao !== situacao);
  const laboratorios = !erro && !carregando ? resultado.lista : null;
  const visiveis = laboratorios ? filtrarPorArea(laboratorios, area) : [];
  const nenhumCadastrado = laboratorios !== null && laboratorios.length === 0;

  return (
    <section className="grade-laboratorios" aria-labelledby="titulo-grade-laboratorios">
      <SectionHeader
        id="titulo-grade-laboratorios"
        title="Laboratórios"
        subtitle={
          podeGerenciar
            ? 'Cadastre, edite e acompanhe o local, a capacidade e a descrição de cada laboratório'
            : 'Consulte o local, a capacidade e a descrição de cada laboratório'
        }
      >
        {podeGerenciar && (
          <Button variant="primary" onClick={handleNovo}>
            + Novo laboratório
          </Button>
        )}
      </SectionHeader>

      <div className="grade-laboratorios__filtros">
        <div className="grade-laboratorios__filtro">
          <SegmentedControl
            ariaLabel="Filtrar por área"
            options={FILTROS_DE_AREA}
            value={area}
            onChange={setArea}
          />
        </div>
        <div className="grade-laboratorios__filtro">
          <SegmentedControl
            ariaLabel="Filtrar por situação"
            options={FILTROS_SITUACAO}
            value={situacao}
            onChange={handleMudarSituacao}
          />
        </div>
      </div>

      {erro && (
        <ErrorState
          title="Erro ao carregar laboratórios"
          message={erro}
          onRetry={handleTentarDeNovo}
        />
      )}

      {carregando && <LoadingState label="Carregando laboratórios..." />}

      {laboratorios !== null && (
        <div
          ref={listaRef}
          tabIndex={-1}
          role="region"
          aria-label="Lista de laboratórios"
          className="grade-laboratorios__lista"
        >
          {visiveis.length > 0 && (
            <div className="grade-laboratorios__grade">
              {visiveis.map((laboratorio) => (
                <LaboratorioCard key={laboratorio.id} laboratorio={laboratorio}>
                  <div className="grade-laboratorios__acoes">
                    <Link
                      to={getDashboardLaboratorioPath(laboratorio.id)}
                      className="grade-laboratorios__link"
                      aria-label={`Ver dashboard de ${laboratorio.nome}`}
                    >
                      Ver dashboard
                    </Link>
                    {podeGerenciar && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditar(laboratorio)}
                        aria-label={`Editar ${laboratorio.nome}`}
                      >
                        Editar
                      </Button>
                    )}
                    {podeGerenciar && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLabEquipamentos(laboratorio)}
                        aria-label={`Equipamentos de ${laboratorio.nome}`}
                      >
                        Equipamentos
                      </Button>
                    )}
                    {podeExcluir && laboratorio.ativo && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setParaDesativar(laboratorio)}
                        aria-label={`Desativar ${laboratorio.nome}`}
                      >
                        Desativar
                      </Button>
                    )}
                    {podeExcluir && !laboratorio.ativo && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setParaReativar(laboratorio)}
                        aria-label={`Reativar ${laboratorio.nome}`}
                      >
                        Reativar
                      </Button>
                    )}
                  </div>
                </LaboratorioCard>
              ))}
            </div>
          )}

          {visiveis.length === 0 && nenhumCadastrado && (
            <EmptyState title="Nenhum laboratório encontrado">
              {situacao === 'INATIVOS'
                ? 'Não há laboratórios desativados.'
                : podeGerenciar
                  ? 'Use o botão "+ Novo laboratório" para cadastrar o primeiro.'
                  : 'Ainda não há laboratórios cadastrados.'}
            </EmptyState>
          )}

          {visiveis.length === 0 && !nenhumCadastrado && (
            <EmptyState title="Nenhum laboratório nesta área">
              Escolha outra área no filtro para ver os laboratórios.
            </EmptyState>
          )}
        </div>
      )}

      {podeGerenciar && (
        <LaboratorioModal
          open={modalAberto}
          onClose={() => setModalAberto(false)}
          laboratorio={emEdicao}
          areas={areas}
          areasErro={areasErro}
          onSuccess={recarregar}
        />
      )}

      {podeGerenciar && (
        <EquipamentosModal
          open={Boolean(labEquipamentos)}
          onClose={() => setLabEquipamentos(null)}
          laboratorio={labEquipamentos}
        />
      )}

      <ConfirmDialog
        open={Boolean(paraDesativar)}
        title="Desativar laboratório"
        message={
          paraDesativar
            ? `Tem certeza que deseja desativar "${paraDesativar.nome}"? Ele deixa de aparecer para os docentes reservarem, mas o histórico de reservas continua guardado e você pode reativá-lo depois.`
            : ''
        }
        confirmLabel="Desativar"
        variant="danger"
        loading={processando}
        onConfirm={handleConfirmarDesativacao}
        onCancel={() => setParaDesativar(null)}
      />

      <ConfirmDialog
        open={Boolean(paraReativar)}
        title="Reativar laboratório"
        message={
          paraReativar
            ? `Reativar "${paraReativar.nome}"? Ele volta a aparecer para os docentes reservarem.`
            : ''
        }
        confirmLabel="Reativar"
        variant="primary"
        loading={processando}
        onConfirm={handleConfirmarReativacao}
        onCancel={() => setParaReativar(null)}
      />
    </section>
  );
}
