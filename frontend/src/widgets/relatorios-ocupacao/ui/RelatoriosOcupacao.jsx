import { useEffect, useState } from 'react';
import { getRelatorioOcupacao } from '@/entities/relatorio';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { EmptyState, ErrorState, LoadingState } from '@/shared/ui/State';
import './RelatoriosOcupacao.css';

const AREAS = [
  { value: 'TODAS', label: 'Todas' },
  { value: 'SAUDE', label: 'Saúde' },
  { value: 'TI', label: 'TI' },
];

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

export function RelatoriosOcupacao() {
  const [area, setArea] = useState('TODAS');
  const [mesAno, setMesAno] = useState(currentMonth);
  const [resultado, setResultado] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const requestKey = `${area}-${mesAno}-${tentativa}`;

  useEffect(() => {
    let ativo = true;
    getRelatorioOcupacao({ area, mesAno })
      .then((dados) => ativo && setResultado({ key: requestKey, dados }))
      .catch(
        (error) =>
          ativo &&
          setResultado({
            key: requestKey,
            erro: error?.message || 'Não foi possível carregar o relatório.',
          }),
      );
    return () => {
      ativo = false;
    };
  }, [area, mesAno, tentativa, requestKey]);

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
        </div>
      </SectionHeader>

      {erro && <ErrorState message={erro} onRetry={() => setTentativa((value) => value + 1)} />}
      {!erro && !relatorio && <LoadingState label="Carregando relatório..." count={4} />}
      {!erro && relatorio && (
        <div className="relatorios-ocupacao__content">
          <div className="relatorios-ocupacao__cards">
            <article className="relatorios-ocupacao__card">
              <span>Taxa de ocupação geral</span>
              <strong>{relatorio.ocupacaoGeral.percentual}%</strong>
              <small>
                Saúde {relatorio.ocupacaoGeral.saude}% · Tecnologia{' '}
                {relatorio.ocupacaoGeral.tecnologia}%
              </small>
            </article>
            <article className="relatorios-ocupacao__card">
              <span>Horas reservadas no mês</span>
              <strong>{relatorio.horasReservadas}h</strong>
              <small>Reservas aprovadas no período selecionado</small>
            </article>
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
