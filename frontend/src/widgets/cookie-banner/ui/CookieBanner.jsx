import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/config/routes.js';
import { getCookieConsent, saveCookieConsent } from '@/shared/lib';
import { Button } from '@/shared/ui/Button';
import './CookieBanner.css';

export function CookieBanner() {
  const [consentimento, setConsentimento] = useState(() => getCookieConsent());
  const [configurando, setConfigurando] = useState(false);
  const [preferencias, setPreferencias] = useState(false);

  if (consentimento) {
    return null;
  }

  function handleSalvar(aceitarPreferencias) {
    const salvo = saveCookieConsent({ preferencias: aceitarPreferencias });
    setConsentimento(salvo);
    window.dispatchEvent(new CustomEvent('serlabs:cookie-consent-saved'));
  }

  return (
    <section
      className="cookie-banner"
      role="region"
      aria-label="Aviso de privacidade e armazenamento local"
    >
      <div>
        <h2 className="cookie-banner__titulo">Privacidade e armazenamento local</h2>
        <p className="cookie-banner__texto">
          O SERLabs utiliza armazenamento local essencial (<code>localStorage</code>) para manter
          sua sessão autenticada e não usa cookies de rastreamento publicitário. Consulte nossa{' '}
          <Link to={ROUTES.POLITICA_PRIVACIDADE}>Política de Privacidade</Link> e os{' '}
          <Link to={ROUTES.TERMOS_USO}>Termos de Uso</Link>.
        </p>
      </div>

      {configurando && (
        <div className="cookie-banner__config">
          <div className="cookie-banner__opcao">
            <div>
              <div className="cookie-banner__opcao-titulo">Armazenamento essencial</div>
              <div className="cookie-banner__opcao-desc">
                Necessário para autenticação (JWT) e segurança da sessão. Sempre ativo.
              </div>
            </div>
            <input type="checkbox" checked disabled aria-label="Armazenamento essencial" />
          </div>
          <label className="cookie-banner__opcao">
            <div>
              <div className="cookie-banner__opcao-titulo">Preferências de interface</div>
              <div className="cookie-banner__opcao-desc">
                Salva preferências opcionais de visualização no navegador.
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferencias}
              onChange={(e) => setPreferencias(e.target.checked)}
            />
          </label>
        </div>
      )}

      <div className="cookie-banner__acoes">
        <Button variant="outline" size="sm" onClick={() => setConfigurando((prev) => !prev)}>
          {configurando ? 'Ocultar opções' : 'Configurar'}
        </Button>
        <Button variant="outline" size="sm" onClick={() => handleSalvar(false)}>
          Apenas essenciais
        </Button>
        {configurando ? (
          <Button variant="primary" size="sm" onClick={() => handleSalvar(preferencias)}>
            Salvar preferências
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={() => handleSalvar(true)}>
            Aceitar todos
          </Button>
        )}
      </div>
    </section>
  );
}
