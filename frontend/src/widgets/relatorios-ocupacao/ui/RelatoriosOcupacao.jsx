import { useEffect, useState } from 'react';
import { exportarRelatorio, getMetricas, getRelatorioOcupacao } from '@/entities/relatorio';
import { Button } from '@/shared/ui/Button';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import './RelatoriosOcupacao.css';

const AREAS = [
  { value: 'TODAS', label: 'Todas' },
  { value: 'SAUDE', label: 'Saúde' },
  { value: 'TI', label: 'TI' },
];

function currentMonth() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function RelatoriosOcupacao() {
  const toast = useToast();
  const [area, setArea] = useState('TODAS');
  const [mesAno, setMesAno] = useState(currentMonth);
  const [resultado, setResultado] = useState(null);
  const [metricas, setMetricas] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [exportando, setExportando] = useState(false);
  const requestKey = `${area}-${mesAno}-${tentativa}`;

  useEffect(() => {
    let ativo = true;

    Promise.all([
      getRelatorioOcupacao({ area, mesAno }),
      getMetricas({ area, mesAno }).catch(() => null),
    ])
      .then(([dadosOcupacao, dadosMetricas]) => {
        if (!ativo) return;
        setResultado({ key: requestKey, dados: dadosOcupacao });
        if (dadosMetricas) setMetricas(dadosMetricas);
      })
      .catch((error) => {
        if (!ativo) return;
        setResultado({
          key: requestKey,
          erro: error?.message || 'Não foi possível carregar o relatório.',
        });
      });

    return () => {
      ativo = false;
    };
  }, [area, mesAno, tentativa, requestKey]);

  const handleExportar = async () => {
    setExportando(true);
    try {
      await exportarRelatorio({ area, mesAno });
      toast.success('Relatório CSV baixado com sucesso!');
    } catch (err) {
      toast.error(err?.message || 'Erro ao exportar relatório CSV.');
    } finally {
      setExportando(false);
    }
  };

  const carregando = resultado?.key !== requestKey;
  const erro = carregando ? null : resultado?.erro;
  const relatorio = carregando ? null : resultado?.dados;

  return (
    <section className="relatorios-ocupacao" aria-labelledby="titulo-relatorios">
      <SectionHeader
        id="titulo-relatorios"
        title="Relatórios"
        subtitle="Acompanhe a utilização dos laboratórios e os padrões de solicitação"
      >
        <div className="relatorios-ocupacao__filters">
          <SegmentedControl
            ariaLabel="Filtrar relatório por área"
            options={AREAS}
            value={area}
            onChange={setArea}
          />
          <label className="relatorios-ocupacao__month">
            <span>Mês/Ano</span>
            <input
              type="month"
              value={mesAno}
              onChange={(event) => setMesAno(event.target.value)}
            />
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportar}
            loading={exportando}
            disabled={carregando || exportando}
          >
            Exportar CSV
          </Button>
        </div>
      </SectionHeader>

      {erro && <ErrorState message={erro} onRetry={() => setTentativa((value) => value + 1)} />}
      {!erro && !relatorio && <LoadingState label="Carregando relatório..." count={4} />}
      {!erro && relatorio && (
        <div className="relatorios-ocupacao__content">
          <div className="relatorios-ocupacao__cards">
            <article className="relatorios-ocupacao__card">
              <span>Taxa de ocupação geral</span>
              <strong>{relatorio.ocupacaoGeral?.percentual ?? 0}%</strong>
              <small>
                Saúde {relatorio.ocupacaoGeral?.saude ?? 0}% · Tecnologia{' '}
                {relatorio.ocupacaoGeral?.tecnologia ?? 0}%
              </small>
            </article>

            <article className="relatorios-ocupacao__card">
              <span>Horas reservadas no mês</span>
              <strong>{relatorio.horasReservadas ?? 0}h</strong>
              <small>Reservas aprovadas no período selecionado</small>
            </article>

            {metricas && (
              <>
                <article className="relatorios-ocupacao__card">
                  <span>Taxa de aprovação</span>
                  <strong>{metricas.taxaAprovacao ?? 0}%</strong>
                  <small>
                    {metricas.porStatus?.APROVADA ?? metricas.porStatus?.aprovadas ?? 0} aprovadas
                    de{' '}
                    {(metricas.porStatus?.APROVADA ?? metricas.porStatus?.aprovadas ?? 0) +
                      (metricas.porStatus?.REJEITADA ?? metricas.porStatus?.rejeitadas ?? 0)}
                  </small>
                </article>

                <article className="relatorios-ocupacao__card">
                  <span>Tempo médio de aprovação</span>
                  <strong>{metricas.tempoMedioAprovacaoHoras ?? 0}h</strong>
                  <small>Desde a solicitação até a decisão</small>
                </article>
              </>
            )}
          </div>

          {relatorio.docentesTop?.length > 0 && relatorio.horariosPico?.length > 0 ? (
            <div className="relatorios-ocupacao__lists">
              <article className="relatorios-ocupacao__panel">
                <h3>Docentes que mais reservam</h3>
                <ol>
                  {relatorio.docentesTop.map((item) => (
                    <li key={item.nome}>
                      <span>{item.nome}</span>
                      <strong>{item.horas}h</strong>
                    </li>
                  ))}
                </ol>
              </article>
              <article className="relatorios-ocupacao__panel">
                <h3>Horários de pico</h3>
                <ol>
                  {relatorio.horariosPico.map((item) => (
                    <li key={item.horario}>
                      <span>{item.horario}</span>
                      <strong>{item.solicitacoes} solicitações</strong>
                    </li>
                  ))}
                </ol>
              </article>
            </div>
          ) : (
            <EmptyState title="Sem dados para o período">
              Não há reservas suficientes para gerar os rankings.
            </EmptyState>
          )}
        </div>
      )}
    </section>
  );
}
