import { useEffect, useState } from 'react';
import {
  FILTROS_DE_AREA,
  FILTRO_TODAS_AS_AREAS,
  LabStatusCard,
  filtrarPorArea,
  getStatusAoVivo,
} from '@/entities/laboratorio';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { INTERVALO_ATUALIZACAO_MS } from '../model/config.js';
import './PainelAoVivo.css';

function contarPorSituacao(laboratorios) {
  const total = { EM_AULA: 0, LIVRE: 0, EM_MANUTENCAO: 0 };
  for (const laboratorio of laboratorios) {
    const situacao = laboratorio.status?.situacao ?? 'LIVRE';
    total[situacao] += 1;
  }
  return total;
}

function formatarHora(data) {
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// "Câmera dos técnicos": todos os laboratórios ao mesmo tempo, com quem está em aula agora.
// Atualiza sozinho; se uma atualização falhar, continua mostrando o último dado conhecido.
export function PainelAoVivo() {
  const [laboratorios, setLaboratorios] = useState(null);
  const [erro, setErro] = useState(null);
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [area, setArea] = useState(FILTRO_TODAS_AS_AREAS);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    function carregar() {
      getStatusAoVivo()
        .then((dados) => {
          if (!ativo) return;
          setLaboratorios(dados);
          setErro(null);
          setAtualizadoEm(new Date());
        })
        .catch((error) => {
          if (!ativo) return;
          setErro(error?.message || 'Não foi possível carregar a situação dos laboratórios.');
        });
    }

    carregar();
    const intervalId = setInterval(carregar, INTERVALO_ATUALIZACAO_MS);

    return () => {
      ativo = false;
      clearInterval(intervalId);
    };
  }, [tentativa]);

  function handleTentarDeNovo() {
    setErro(null);
    setTentativa((atual) => atual + 1);
  }

  const visiveis = laboratorios ? filtrarPorArea(laboratorios, area) : [];
  const total = contarPorSituacao(visiveis);

  return (
    <section className="painel-ao-vivo" aria-labelledby="titulo-painel-ao-vivo">
      <SectionHeader
        id="titulo-painel-ao-vivo"
        title="Painel ao vivo"
        subtitle="Veja quais laboratórios estão em aula agora e quais estão livres"
      >
        <SegmentedControl
          ariaLabel="Filtrar por área"
          options={FILTROS_DE_AREA}
          value={area}
          onChange={setArea}
        />
      </SectionHeader>

      {laboratorios === null && erro && <ErrorState message={erro} onRetry={handleTentarDeNovo} />}

      {laboratorios === null && !erro && <LoadingState label="Carregando laboratórios..." />}

      {laboratorios !== null && (
        <>
          <div className="painel-ao-vivo__resumo" aria-live="polite">
            <span>{total.EM_AULA} em aula</span>
            <span>{total.LIVRE} livres</span>
            <span>{total.EM_MANUTENCAO} em manutenção</span>
            {atualizadoEm && (
              <span className="painel-ao-vivo__hora">
                Atualizado às {formatarHora(atualizadoEm)}
              </span>
            )}
          </div>

          {erro && (
            <p className="painel-ao-vivo__aviso" role="status">
              Não foi possível atualizar agora. Mostrando os últimos dados recebidos.
            </p>
          )}

          {visiveis.length > 0 ? (
            <div className="painel-ao-vivo__grade">
              {visiveis.map((laboratorio) => (
                <LabStatusCard key={laboratorio.id} laboratorio={laboratorio} />
              ))}
            </div>
          ) : (
            <EmptyState title="Nenhum laboratório nesta área">
              Escolha outra área no filtro para ver os laboratórios.
            </EmptyState>
          )}
        </>
      )}
    </section>
  );
}
