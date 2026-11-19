import './PassoDataHorario.css';

export function PainelDataHorario({ rascunho }) {
  const isSaude =
    rascunho?.area?.codigo === 'SAUDE' || rascunho?.laboratorio?.area_codigo === 'SAUDE';

  return (
    <div className="painel-data-horario">
      <h4 className="painel-data-horario__title">Regras e Disponibilidade</h4>

      <section className="painel-data-horario__section">
        <h5 className="painel-data-horario__subtitle">Legenda dos turnos no calendário</h5>
        <ul className="painel-data-horario__legend-list">
          <li className="painel-data-horario__legend-item">
            <span className="painel-data-horario__dot painel-data-horario__dot--free" />
            <span>
              <strong>Verde (Livre):</strong> menos de 50% dos minutos ocupados e espaço livre para
              novas aulas.
            </span>
          </li>
          <li className="painel-data-horario__legend-item">
            <span className="painel-data-horario__dot painel-data-horario__dot--pending" />
            <span>
              <strong>Amarelo (Quase ocupado):</strong> mais de 50% ocupado, mas ainda cabe ao menos
              um bloco.
            </span>
          </li>
          <li className="painel-data-horario__legend-item">
            <span className="painel-data-horario__dot painel-data-horario__dot--busy" />
            <span>
              <strong>Vermelho (Ocupado):</strong> sem espaço disponível para agendamento no turno.
            </span>
          </li>
        </ul>
      </section>

      <section className="painel-data-horario__section">
        <h5 className="painel-data-horario__subtitle">Prazos de agendamento</h5>
        <ul className="painel-data-horario__rules-list">
          <li>
            <strong>Antecedência mínima:</strong> 72 horas para preparação técnica dos equipamentos
            e materiais.
          </li>
          <li>
            <strong>Antecedência máxima:</strong>{' '}
            {rascunho?.area?.codigo === 'TI'
              ? 'sem restrição de 15 dias (conforme calendário acadêmico).'
              : 'até 15 dias corridos da data atual.'}
          </li>
          <li>
            <strong>Intervalo técnico:</strong> 5 minutos de intervalo de segurança obrigatório
            entre reservas consecutivas.
          </li>
          {isSaude && (
            <li>
              <strong>Blocos de aula (Saúde):</strong> cada grupo deve ter duração em múltiplos
              exatos de 50 minutos.
            </li>
          )}
        </ul>
      </section>

      {rascunho?.turma?.dias_semana?.length > 0 && (
        <section className="painel-data-horario__section">
          <h5 className="painel-data-horario__subtitle">Dias regulares da turma</h5>
          <p className="painel-data-horario__text">
            Os dias da semana em que esta turma tem aula aparecem com destaque sutil no calendário
            para facilitar sua escolha.
          </p>
        </section>
      )}
    </div>
  );
}
