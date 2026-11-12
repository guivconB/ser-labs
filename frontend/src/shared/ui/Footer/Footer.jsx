import logoInstituicao from '@/shared/assets/brand/logo-uninassau.svg';
import './Footer.css';

// Rodapé das telas: logo da instituição e identificação do sistema.
export function Footer({ className }) {
  const ano = new Date().getFullYear();

  return (
    <footer className={['ui-footer', className].filter(Boolean).join(' ')}>
      <img className="ui-footer__logo" src={logoInstituicao} alt="UNINASSAU" />
      <p className="ui-footer__texto">
        SERLabs · Agendamento de laboratórios
        <span className="ui-footer__ano"> · © {ano}</span>
      </p>
    </footer>
  );
}
