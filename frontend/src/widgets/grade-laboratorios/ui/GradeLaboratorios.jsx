import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FILTROS_DE_AREA,
  FILTRO_TODAS_AS_AREAS,
  LaboratorioCard,
  filtrarPorArea,
  getLaboratorios,
} from '@/entities/laboratorio';
import { getDashboardLaboratorioPath } from '@/shared/config/routes.js';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import './GradeLaboratorios.css';

// Lista dos laboratórios cadastrados, com os detalhes de cada um e filtro por área.
// Criar, editar e excluir laboratórios fica para o inventário (ainda sem desenho no Figma).
export function GradeLaboratorios() {
  const [laboratorios, setLaboratorios] = useState(null);
  const [erro, setErro] = useState(null);
  const [area, setArea] = useState(FILTRO_TODAS_AS_AREAS);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    getLaboratorios()
      .then((dados) => {
        if (!ativo) return;
        setLaboratorios(dados);
        setErro(null);
      })
      .catch((error) => {
        if (!ativo) return;
        setErro(error?.message || 'Não foi possível carregar os laboratórios.');
      });

    return () => {
      ativo = false;
    };
  }, [tentativa]);

  function handleTentarDeNovo() {
    setErro(null);
    setTentativa((atual) => atual + 1);
  }

  const visiveis = laboratorios ? filtrarPorArea(laboratorios, area) : [];

  return (
    <section className="grade-laboratorios" aria-labelledby="titulo-grade-laboratorios">
      <SectionHeader
        id="titulo-grade-laboratorios"
        title="Laboratórios"
        subtitle="Consulte o local, a capacidade e a descrição de cada laboratório"
      >
        <SegmentedControl
          ariaLabel="Filtrar por área"
          options={FILTROS_DE_AREA}
          value={area}
          onChange={setArea}
        />
      </SectionHeader>

      {erro && <ErrorState message={erro} onRetry={handleTentarDeNovo} />}

      {!erro && laboratorios === null && <LoadingState label="Carregando laboratórios..." />}

      {!erro && laboratorios !== null && visiveis.length > 0 && (
        <div className="grade-laboratorios__grade">
          {visiveis.map((laboratorio) => (
            <LaboratorioCard key={laboratorio.id} laboratorio={laboratorio}>
              <Link
                to={getDashboardLaboratorioPath(laboratorio.id)}
                className="grade-laboratorios__link"
                aria-label={`Ver dashboard de ${laboratorio.nome}`}
              >
                Ver dashboard
              </Link>
            </LaboratorioCard>
          ))}
        </div>
      )}

      {!erro && laboratorios !== null && visiveis.length === 0 && (
        <EmptyState title="Nenhum laboratório nesta área">
          Escolha outra área no filtro para ver os laboratórios.
        </EmptyState>
      )}
    </section>
  );
}
