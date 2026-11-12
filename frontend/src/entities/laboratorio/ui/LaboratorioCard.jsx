import { AREA_LABEL } from '../model/areas.js';
import './LaboratorioCard.css';

// Card da grade de laboratórios: os dados cadastrais de um laboratório (item de getLaboratorios()).
// Quem usa o card pode passar ações (links, botões) como children.
export function LaboratorioCard({ laboratorio, children }) {
  return (
    <article className="laboratorio-card" aria-label={laboratorio.nome}>
      <header className="laboratorio-card__header">
        <span className="laboratorio-card__area">
          {AREA_LABEL[laboratorio.area_codigo] ?? laboratorio.area_codigo}
        </span>
        {!laboratorio.ativo && <span className="laboratorio-card__inactive">Inativo</span>}
      </header>

      <h3 className="laboratorio-card__name">{laboratorio.nome}</h3>

      <dl className="laboratorio-card__details">
        <div>
          <dt>Local</dt>
          <dd>{laboratorio.localizacao || 'Não informado'}</dd>
        </div>
        <div>
          <dt>Capacidade</dt>
          <dd>{laboratorio.capacidade} alunos</dd>
        </div>
      </dl>

      <p className="laboratorio-card__description">
        {laboratorio.descricao ?? 'Sem descrição cadastrada.'}
      </p>

      {children && <div className="laboratorio-card__actions">{children}</div>}
    </article>
  );
}
