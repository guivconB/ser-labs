import './PassoLaboratorio.css';

// Estados que o backend devolve em equipamentos[].estado; OPERACIONAL fica sem etiqueta.
const ESTADO_EQUIPAMENTO = { EM_MANUTENCAO: 'Em manutenção' };

function IconeSaude() {
  return (
    <svg
      className="painel-lab__icon"
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}

function IconeTI() {
  return (
    <svg
      className="painel-lab__icon"
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

export function PainelLaboratorio({ rascunho }) {
  const laboratorio = rascunho?.laboratorio;
  const area = rascunho?.area;
  const isSaude = area?.codigo === 'SAUDE' || laboratorio?.area_codigo === 'SAUDE';

  if (!laboratorio) {
    return (
      <div className="painel-lab painel-lab--empty">
        <h4 className="painel-lab__title">Detalhes do laboratório</h4>
        <p className="painel-lab__hint">
          Selecione a área e um laboratório para visualizar a capacidade, localização e equipamentos
          disponíveis.
        </p>
      </div>
    );
  }

  const equipamentos = Array.isArray(laboratorio.equipamentos) ? laboratorio.equipamentos : [];

  return (
    <div className="painel-lab">
      <h4 className="painel-lab__title">Detalhes do laboratório</h4>

      <div className="painel-lab__media">
        {laboratorio.foto_url ? (
          <img
            src={laboratorio.foto_url}
            alt={`Foto do laboratório ${laboratorio.nome}`}
            className="painel-lab__photo"
          />
        ) : (
          <div
            className={`painel-lab__icon-box ${isSaude ? 'painel-lab__icon-box--saude' : 'painel-lab__icon-box--ti'}`}
            data-testid={`icone-area-${isSaude ? 'saude' : 'ti'}`}
          >
            {isSaude ? <IconeSaude /> : <IconeTI />}
          </div>
        )}
      </div>

      <div className="painel-lab__info">
        <h5 className="painel-lab__name">{laboratorio.nome}</h5>
        {laboratorio.localizacao && (
          <p className="painel-lab__location">{laboratorio.localizacao}</p>
        )}
        <p className="painel-lab__capacity">
          Comporta até <strong>{laboratorio.capacidade}</strong> pessoas
        </p>
      </div>

      {laboratorio.descricao && (
        <div className="painel-lab__section">
          <span className="painel-lab__section-label">Descrição</span>
          <p className="painel-lab__description">{laboratorio.descricao}</p>
        </div>
      )}

      <div className="painel-lab__section">
        <span className="painel-lab__section-label">Equipamentos cadastrados</span>
        {equipamentos.length > 0 ? (
          <ul className="painel-lab__equip-list">
            {equipamentos.map((eq, idx) => {
              const nome = typeof eq === 'string' ? eq : eq?.nome || '';
              const id = typeof eq === 'object' && eq?.id ? eq.id : `${nome}-${idx}`;
              const quantidade =
                typeof eq === 'object' && eq?.quantidade != null ? `${eq.quantidade} un.` : '';
              // Só destaca o que foge do normal: equipamento em uso não precisa de etiqueta
              const estado =
                typeof eq === 'object' && ESTADO_EQUIPAMENTO[eq?.estado]
                  ? `· ${ESTADO_EQUIPAMENTO[eq.estado]}`
                  : '';
              return (
                <li key={id} className="painel-lab__equip-item">
                  <span className="painel-lab__equip-name">{nome}</span>
                  {(quantidade || estado) && (
                    <span className="painel-lab__equip-meta">
                      {quantidade} {estado}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="painel-lab__hint">Nenhum equipamento listado.</p>
        )}
      </div>
    </div>
  );
}
