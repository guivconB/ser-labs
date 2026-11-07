import { useEffect, useState } from 'react';
import { AREA_LABEL, getDashboardLaboratorio } from '@/entities/laboratorio';
import { formatRelativeDate } from '@/shared/lib';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { ErrorState, LoadingState } from '@/shared/ui/State';
import './DashboardLaboratorio.css';

const PERIODOS = [
  { value: 'DIA', label: 'Dia' },
  { value: 'SEMANA', label: 'Semana' },
  { value: 'MES', label: 'Mês' },
];

const PERIODO_TEXTO = { DIA: 'hoje', SEMANA: 'nesta semana', MES: 'neste mês' };

// Os quatro valores de reservas.status no schema.sql
const STATUS_LABEL = {
  PENDENTE: 'Pendente',
  APROVADA: 'Aprovada',
  REJEITADA: 'Rejeitada',
  CANCELADA: 'Cancelada',
};

// Lista ordenada com uma barra proporcional ao maior valor (sem biblioteca de gráficos).
// getKey precisa ser único: dois docentes podem ter o mesmo nome.
function Ranking({ itens, getKey, getRotulo, getTotal, vazio }) {
  if (itens.length === 0) return <p className="dash-lab__empty">{vazio}</p>;

  const maior = Math.max(...itens.map(getTotal));

  return (
    <ol className="dash-lab__ranking">
      {itens.map((item) => (
        <li key={getKey(item)} className="dash-lab__ranking-item">
          <div className="dash-lab__ranking-line">
            <span>{getRotulo(item)}</span>
            <strong>{getTotal(item)}</strong>
          </div>
          <div className="dash-lab__bar" aria-hidden="true">
            <div
              className="dash-lab__bar-fill"
              style={{ width: `${(getTotal(item) / maior) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

// Dashboard de um laboratório: números do período escolhido e os agendamentos da semana.
// Ainda é um wireframe no Figma (frame 358:763); aqui entram os widgets que têm título.
export function DashboardLaboratorio({ laboratorioId }) {
  const [periodo, setPeriodo] = useState('SEMANA');
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [naoEncontrado, setNaoEncontrado] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    getDashboardLaboratorio(laboratorioId, periodo)
      .then((resposta) => {
        if (!ativo) return;
        setDados(resposta);
        setErro(null);
      })
      .catch((error) => {
        if (!ativo) return;
        setNaoEncontrado(error?.status === 404);
        setErro(error?.message || 'Não foi possível carregar o dashboard.');
      });

    return () => {
      ativo = false;
    };
  }, [laboratorioId, periodo, tentativa]);

  function handlePeriodo(novoPeriodo) {
    setPeriodo(novoPeriodo);
    setDados(null);
    setErro(null);
  }

  function handleTentarDeNovo() {
    setDados(null);
    setErro(null);
    setTentativa((atual) => atual + 1);
  }

  // Laboratório que não existe: tentar de novo não resolve, então não oferece o botão
  if (erro && naoEncontrado) {
    return (
      <ErrorState
        title="Laboratório não encontrado"
        message="Ele pode ter sido removido ou o endereço está incorreto."
      />
    );
  }
  if (erro) return <ErrorState message={erro} onRetry={handleTentarDeNovo} />;
  if (!dados) return <LoadingState label="Carregando dashboard..." count={4} />;

  const { laboratorio } = dados;

  return (
    <section className="dash-lab" aria-labelledby="titulo-dashboard-laboratorio">
      <header className="dash-lab__header">
        <div>
          <p className="dash-lab__eyebrow">
            Laboratório · {AREA_LABEL[laboratorio.area_codigo] ?? laboratorio.area_codigo}
          </p>
          <h2 id="titulo-dashboard-laboratorio" className="dash-lab__title">
            {laboratorio.nome}
          </h2>
          <p className="dash-lab__place">{laboratorio.localizacao}</p>
        </div>
        <SegmentedControl
          ariaLabel="Período"
          options={PERIODOS}
          value={periodo}
          onChange={handlePeriodo}
        />
      </header>

      <div className="dash-lab__grid">
        <article className="dash-lab__card dash-lab__card--kpi" aria-labelledby="dash-lab-total">
          <h3 id="dash-lab-total" className="dash-lab__card-title">
            Agendamentos
          </h3>
          <p className="dash-lab__kpi">{dados.total_agendamentos}</p>
          <p className="dash-lab__kpi-hint">{PERIODO_TEXTO[periodo]}</p>
        </article>

        <article className="dash-lab__card" aria-labelledby="dash-lab-professores">
          <h3 id="dash-lab-professores" className="dash-lab__card-title">
            Professores mais frequentes
          </h3>
          <Ranking
            itens={dados.professores_frequentes}
            getKey={(item) => item.docente_id}
            getRotulo={(item) => item.docente_nome}
            getTotal={(item) => item.total}
            vazio="Nenhum agendamento neste período."
          />
        </article>

        <article className="dash-lab__card" aria-labelledby="dash-lab-horarios">
          <h3 id="dash-lab-horarios" className="dash-lab__card-title">
            Horário mais solicitado
          </h3>
          <Ranking
            itens={dados.horarios_mais_solicitados}
            getKey={(item) => item.hora_inicio}
            getRotulo={(item) => item.hora_inicio}
            getTotal={(item) => item.total}
            vazio="Nenhum agendamento neste período."
          />
        </article>

        <article className="dash-lab__card dash-lab__card--wide" aria-labelledby="dash-lab-semana">
          <h3 id="dash-lab-semana" className="dash-lab__card-title">
            Agendamentos da semana
          </h3>
          {dados.agendamentos_semana.length > 0 ? (
            <ul className="dash-lab__week">
              {dados.agendamentos_semana.map((item) => (
                <li key={item.reserva_id} className="dash-lab__week-item">
                  <span className="dash-lab__week-date">{formatRelativeDate(item.data)}</span>
                  <span>
                    {item.hora_inicio} – {item.hora_fim}
                  </span>
                  <span className="dash-lab__week-who">
                    <strong>{item.disciplina}</strong> · {item.docente_nome}
                  </span>
                  <span
                    className={`dash-lab__status dash-lab__status--${item.status.toLowerCase()}`}
                  >
                    {STATUS_LABEL[item.status] ?? item.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-lab__empty">Nenhum agendamento nesta semana.</p>
          )}
        </article>
      </div>
    </section>
  );
}
