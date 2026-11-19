import logoInstituicao from '@/shared/assets/brand/logo-uninassau.svg';
import { ROUTES } from '@/shared/config/routes.js';
import './Footer.css';

// Rodapé das telas: logo da instituição, identificação do sistema e links legais (LGPD).
export function Footer({ className }) {
  const ano = new Date().getFullYear();

  return (
    <footer className={['ui-footer', className].filter(Boolean).join(' ')}>
      <img className="ui-footer__logo" src={logoInstituicao} alt="UNINASSAU" />
      <p className="ui-footer__texto">
        SERLabs · Agendamento de laboratórios
        <span className="ui-footer__ano"> · © {ano}</span>
      </p>
      <nav className="ui-footer__links" aria-label="Links legais">
        <a className="ui-footer__link" href={ROUTES.POLITICA_PRIVACIDADE}>
          Política de Privacidade
        </a>
        <span aria-hidden="true">·</span>
        <a className="ui-footer__link" href={ROUTES.TERMOS_USO}>
          Termos de Uso
        </a>
      </nav>
    </footer>
  );
}
