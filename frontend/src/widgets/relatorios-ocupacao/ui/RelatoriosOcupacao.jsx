import { useEffect, useState } from 'react';
import {
  descreverJanela,
  exportarRelatorio,
  exportarRelatorioPdf,
  getMetricas,
  getRelatorioCompleto,
  getRelatorioOcupacao,
  PERIODOS_RELATORIO,
} from '@/entities/relatorio';
import { Button } from '@/shared/ui/Button';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import { useToast } from '@/shared/ui/Toast';
import {
  GraficoBarrasOcupacao,
  GraficoColunasHorarios,
  GraficoRoscaStatus,
} from './GraficosRelatorio.jsx';
import './RelatoriosOcupacao.css';

const AREAS = [
  { value: 'TODAS', label: 'Todas' },
  { value: 'SAUDE', label: 'Saúde' },
  { value: 'TI', label: 'TI' },
];

const PERIODOS = PERIODOS_RELATORIO.map((meses) => ({
  value: String(meses),
  label: meses === 1 ? '1 mês' : `${meses} meses`,
}));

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
  const [periodo, setPeriodo] = useState('1');
  const [resultado, setResultado] = useState(null);
  const [metricas, setMetricas] = useState(null);
  const [completo, setCompleto] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const [exportandoCsv, setExportandoCsv] = useState(false);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const periodoMeses = Number(periodo);
  const requestKey = `${area}-${mesAno}-${periodo}-${tentativa}`;

  useEffect(() => {
    let ativo = true;

    Promise.all([
      getRelatorioOcupacao({ area, mesAno, periodoMeses }),
      getMetricas({ area, mesAno, periodoMeses }).catch(() => null),
      typeof getRelatorioCompleto === 'function'
        ? getRelatorioCompleto({ area, mesAno, periodoMeses }).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([dadosOcupacao, dadosMetricas, dadosCompleto]) => {
        if (!ativo) return;
        setResultado({ key: requestKey, dados: dadosOcupacao });
        setMetricas(dadosMetricas);
        setCompleto(dadosCompleto);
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
  }, [area, mesAno, periodoMeses, tentativa, requestKey]);

  const handleExportarCsv = async () => {
    setExportandoCsv(true);
    try {
      await exportarRelatorio({ area, mesAno, periodoMeses });
      toast.success('Relatório CSV baixado com sucesso!');
    } catch (err) {
      toast.error(err?.message || 'Erro ao exportar relatório CSV.');
    } finally {
      setExportandoCsv(false);
    }
  };

  const handleExportarPdf = async () => {
    setExportandoPdf(true);
    try {
      await exportarRelatorioPdf({ area, mesAno, periodoMeses });
      toast.success('Relatório PDF baixado com sucesso!');
    } catch (err) {
      toast.error(err?.message || 'Erro ao exportar relatório PDF.');
    } finally {
      setExportandoPdf(false);
    }
  };

  const carregando = resultado?.key !== requestKey;
  const erro = carregando ? null : resultado?.erro;
  const relatorio = carregando ? null : resultado?.dados;
  const exportando = exportandoCsv || exportandoPdf;
  const janela = relatorio?.periodo?.fim
    ? descreverJanela(relatorio.periodo.fim, relatorio.periodo.meses ?? periodoMeses)
    : descreverJanela(mesAno, periodoMeses);

  const porStatus = metricas?.porStatus ?? {};
  const aprovadas = porStatus.APROVADA ?? porStatus.aprovadas ?? 0;
  const pendentes = porStatus.PENDENTE ?? porStatus.pendentes ?? 0;
  const rejeitadas = porStatus.REJEITADA ?? porStatus.rejeitadas ?? 0;
  const canceladas = porStatus.CANCELADA ?? porStatus.canceladas ?? 0;

  const usoAulas = completo?.usoAulas;
  const feedbacks = completo?.feedbacks;
  const infraestrutura = completo?.infraestrutura;
  const labsOcupacao = completo?.ocupacaoPorLaboratorio ?? [];
  const cursosTop = completo?.cursosTop ?? [];

  return (
    <section className="relatorios-ocupacao" aria-labelledby="titulo-relatorios">
      <SectionHeader
        id="titulo-relatorios"
        title="Relatórios"
        subtitle="Acompanhe a utilização dos laboratórios, execução das aulas e indicadores de BI"
      >
        <div className="relatorios-ocupacao__filters">
          <SegmentedControl
            ariaLabel="Filtrar relatório por área"
            options={AREAS}
            value={area}
            onChange={setArea}
          />
          <SegmentedControl
            ariaLabel="Período do relatório"
            options={PERIODOS}
            value={periodo}
            onChange={setPeriodo}
          />
          <label className="relatorios-ocupacao__month">
            <span>{periodoMeses > 1 ? 'Até o mês' : 'Mês/Ano'}</span>
            <input
              type="month"
              value={mesAno}
              onChange={(event) => setMesAno(event.target.value)}
            />
          </label>
          <div className="relatorios-ocupacao__exports">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportarCsv}
              loading={exportandoCsv}
              disabled={carregando || exportando}
            >
              Exportar CSV
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleExportarPdf}
              loading={exportandoPdf}
              disabled={carregando || exportando}
            >
              Exportar PDF
            </Button>
          </div>
        </div>
      </SectionHeader>

      {erro && <ErrorState message={erro} onRetry={() => setTentativa((value) => value + 1)} />}
      {!erro && !relatorio && <LoadingState label="Carregando relatório..." count={4} />}
      {!erro && relatorio && (
        <div className="relatorios-ocupacao__content">
          {janela && (
            <p className="relatorios-ocupacao__janela">
              Período: <strong>{janela}</strong>
            </p>
          )}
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
              <span>
                {periodoMeses > 1 ? 'Horas reservadas no período' : 'Horas reservadas no mês'}
              </span>
              <strong>{relatorio.horasReservadas ?? 0}h</strong>
              <small>Reservas aprovadas no período selecionado</small>
            </article>

            {metricas && (
              <>
                <article className="relatorios-ocupacao__card">
                  <span>Taxa de aprovação</span>
                  <strong>{metricas.taxaAprovacao ?? 0}%</strong>
                  <small>
                    {aprovadas} aprovadas · {pendentes} pendentes · {rejeitadas} rejeitadas ·{' '}
                    {canceladas} canceladas
                  </small>
                </article>

                <article className="relatorios-ocupacao__card">
                  <span>Tempo médio de aprovação</span>
                  <strong>{metricas.tempoMedioAprovacaoHoras ?? 0}h</strong>
                  <small>Taxa de rejeição: {metricas.taxaRejeicao ?? 0}%</small>
                </article>
              </>
            )}

            {usoAulas && (
              <article className="relatorios-ocupacao__card">
                <span>Execução das aulas</span>
                <strong>{usoAulas.taxaComparecimento ?? 0}%</strong>
                <small>
                  {usoAulas.aulasIniciadas ?? 0} iniciadas · {usoAulas.aulasFinalizadas ?? 0}{' '}
                  finalizadas de {usoAulas.blocosAprovados ?? 0} blocos (média{' '}
                  {usoAulas.duracaoMediaMin ?? 0} min)
                </small>
              </article>
            )}

            {(feedbacks || infraestrutura) && (
              <article className="relatorios-ocupacao__card">
                <span>Qualidade e infraestrutura</span>
                <strong>{feedbacks?.notaMedia ?? 0}/5</strong>
                <small>
                  {feedbacks?.totalAvaliacoes ?? 0} avaliações ·{' '}
                  {infraestrutura?.equipamentosManutencao ?? 0} equip. em manutenção ·{' '}
                  {infraestrutura?.ocorrenciasAbertas ?? 0} ocorrências abertas
                </small>
              </article>
            )}
          </div>

          <div className="graficos-relatorio">
            {metricas && <GraficoRoscaStatus porStatus={metricas.porStatus} />}
            <GraficoBarrasOcupacao laboratorios={labsOcupacao} />
            <GraficoColunasHorarios horariosPico={relatorio.horariosPico} />
          </div>

          {labsOcupacao.length > 0 && (
            <article className="relatorios-ocupacao__panel">
              <h3>Ocupação por laboratório</h3>
              <div className="relatorios-ocupacao__table-wrap">
                <table className="relatorios-ocupacao__table">
                  <thead>
                    <tr>
                      <th scope="col">Laboratório</th>
                      <th scope="col">Área</th>
                      <th scope="col">Horas</th>
                      <th scope="col">Ocupação</th>
                      <th scope="col">Reservas</th>
                      <th scope="col">Alunos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labsOcupacao.map((lab) => (
                      <tr key={lab.id}>
                        <td>{lab.nome}</td>
                        <td>{lab.area_codigo}</td>
                        <td>{lab.horasReservadas}h</td>
                        <td>{lab.percentualOcupacao}%</td>
                        <td>{lab.totalReservas}</td>
                        <td>{lab.totalAlunos}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          )}

          {relatorio.docentesTop?.length > 0 ||
          relatorio.horariosPico?.length > 0 ||
          cursosTop.length > 0 ? (
            <div className="relatorios-ocupacao__lists">
              {relatorio.docentesTop?.length > 0 && (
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
              )}
              {relatorio.horariosPico?.length > 0 && (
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
              )}
              {cursosTop.length > 0 && (
                <article className="relatorios-ocupacao__panel">
                  <h3>Cursos com maior demanda</h3>
                  <ol>
                    {cursosTop.map((item) => (
                      <li key={item.curso}>
                        <span>{item.curso}</span>
                        <strong>
                          {item.horas}h ({item.alunos} alunos)
                        </strong>
                      </li>
                    ))}
                  </ol>
                </article>
              )}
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
