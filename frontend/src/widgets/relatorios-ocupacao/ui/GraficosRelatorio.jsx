import './GraficosRelatorio.css';

const RAIO_ROSCA = 48;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO_ROSCA;

export function GraficoRoscaStatus({ porStatus }) {
  const aprovadas = porStatus?.APROVADA ?? porStatus?.aprovadas ?? 0;
  const pendentes = porStatus?.PENDENTE ?? porStatus?.pendentes ?? 0;
  const rejeitadas = porStatus?.REJEITADA ?? porStatus?.rejeitadas ?? 0;
  const canceladas = porStatus?.CANCELADA ?? porStatus?.canceladas ?? 0;

  const itens = [
    { id: 'aprovadas', label: 'Aprovadas', valor: aprovadas, cor: 'var(--color-status-free-text)' },
    {
      id: 'pendentes',
      label: 'Pendentes',
      valor: pendentes,
      cor: 'var(--color-status-pending-text)',
    },
    { id: 'rejeitadas', label: 'Rejeitadas', valor: rejeitadas, cor: 'var(--color-error)' },
    {
      id: 'canceladas',
      label: 'Canceladas',
      valor: canceladas,
      cor: 'var(--color-status-muted-text)',
    },
  ];

  const total = itens.reduce((acc, item) => acc + item.valor, 0);

  let acumulado = 0;
  const segmentos = itens.map((item) => {
    const fracao = total > 0 ? item.valor / total : 0;
    const comprimento = fracao * CIRCUNFERENCIA;
    const offset = -acumulado;
    acumulado += comprimento;
    return { ...item, comprimento, offset };
  });

  return (
    <article className="graficos-relatorio__card">
      <h3>Distribuição por status</h3>
      {total === 0 ? (
        <p className="graficos-relatorio__empty">Nenhuma solicitação registrada no período.</p>
      ) : (
        <div className="graficos-relatorio__donut-wrap">
          <svg
            className="graficos-relatorio__donut-svg"
            viewBox="0 0 128 128"
            role="img"
            aria-label={`Distribuição de ${total} solicitações por status`}
          >
            <circle
              cx="64"
              cy="64"
              r={RAIO_ROSCA}
              fill="none"
              stroke="var(--color-surface-subtle)"
              strokeWidth="16"
            />
            {segmentos.map((seg) =>
              seg.valor > 0 ? (
                <circle
                  key={seg.id}
                  cx="64"
                  cy="64"
                  r={RAIO_ROSCA}
                  fill="none"
                  stroke={seg.cor}
                  strokeWidth="16"
                  strokeDasharray={`${seg.comprimento} ${CIRCUNFERENCIA}`}
                  strokeDashoffset={seg.offset}
                  transform="rotate(-90 64 64)"
                />
              ) : null,
            )}
            <text x="64" y="62" textAnchor="middle" className="graficos-relatorio__donut-total">
              {total}
            </text>
            <text x="64" y="76" textAnchor="middle" className="graficos-relatorio__donut-sub">
              solicitações
            </text>
          </svg>

          <ul className="graficos-relatorio__legend">
            {itens.map((item) => {
              const pct = total > 0 ? Math.round((item.valor / total) * 100) : 0;
              return (
                <li key={item.id} className="graficos-relatorio__legend-item">
                  <span className="graficos-relatorio__legend-label">
                    <span
                      className="graficos-relatorio__dot"
                      style={{ backgroundColor: item.cor }}
                      aria-hidden="true"
                    />
                    {item.label}
                  </span>
                  <strong>
                    {item.valor} ({pct}%)
                  </strong>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

export function GraficoBarrasOcupacao({ laboratorios = [] }) {
  const topLabs = laboratorios.slice(0, 6);

  return (
    <article className="graficos-relatorio__card">
      <h3>Ocupação por laboratório (%)</h3>
      {topLabs.length === 0 ? (
        <p className="graficos-relatorio__empty">Sem dados de laboratórios para o período.</p>
      ) : (
        <div
          className="graficos-relatorio__bars"
          role="img"
          aria-label="Gráfico de barras de ocupação por laboratório"
        >
          {topLabs.map((lab) => {
            const areaClass =
              lab.area_codigo === 'SAUDE'
                ? 'graficos-relatorio__bar-fill--saude'
                : lab.area_codigo === 'TI'
                  ? 'graficos-relatorio__bar-fill--ti'
                  : '';
            return (
              <div key={lab.id} className="graficos-relatorio__bar-row">
                <div className="graficos-relatorio__bar-meta">
                  <span>{lab.nome}</span>
                  <strong>
                    {lab.percentualOcupacao}% ({lab.horasReservadas}h)
                  </strong>
                </div>
                <div className="graficos-relatorio__bar-track">
                  <div
                    className={`graficos-relatorio__bar-fill ${areaClass}`.trim()}
                    style={{ width: `${Math.min(100, Math.max(0, lab.percentualOcupacao))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function GraficoColunasHorarios({ horariosPico = [] }) {
  const maxSolicitacoes = horariosPico.reduce(
    (max, item) => Math.max(max, Number(item.solicitacoes) || 0),
    0,
  );

  return (
    <article className="graficos-relatorio__card">
      <h3>Demanda por horário de pico</h3>
      {horariosPico.length === 0 ? (
        <p className="graficos-relatorio__empty">Sem solicitações aprovadas para exibir.</p>
      ) : (
        <div
          className="graficos-relatorio__columns"
          role="img"
          aria-label="Gráfico de colunas dos horários de pico"
        >
          {horariosPico.map((item) => {
            const alturaPct =
              maxSolicitacoes > 0
                ? Math.round(((Number(item.solicitacoes) || 0) / maxSolicitacoes) * 100)
                : 0;
            return (
              <div key={item.horario} className="graficos-relatorio__col-item">
                <span className="graficos-relatorio__col-value">{item.solicitacoes}</span>
                <div
                  className="graficos-relatorio__col-bar"
                  style={{ height: `${Math.max(8, alturaPct)}%` }}
                  title={`${item.horario}: ${item.solicitacoes} solicitações`}
                />
                <span className="graficos-relatorio__col-label">{item.horario}</span>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
