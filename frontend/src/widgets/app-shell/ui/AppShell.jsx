import { useState } from 'react';
import { useSession } from '@/entities/user';
import { TutorialGuiado } from '@/features/tutorial-guiado';
import logoInstituicao from '@/shared/assets/brand/logo-uninassau.svg';
import { Footer } from '@/shared/ui/Footer';
import { Logo } from '@/shared/ui/Logo';
import { getTabsForPerfil } from '../model/tabsConfig.js';
import { HeaderActions } from './HeaderActions.jsx';
import './AppShell.css';

export function AppShell({ titulo, activeTab, onTabChange, children }) {
  const { user } = useSession();
  const activeUnitKey = user?.unidade_id ?? user?.unidade?.id ?? 'default';
  const tabs = getTabsForPerfil(user?.perfil);
  const [internalTab, setInternalTab] = useState(() => tabs[0]?.id ?? '');

  const currentTab =
    activeTab ?? (tabs.some((t) => t.id === internalTab) ? internalTab : (tabs[0]?.id ?? ''));

  const handleSelectTab = (tabId) => {
    setInternalTab(tabId);
    if (onTabChange) {
      onTabChange(tabId);
    }
  };

  const handleTabKeyDown = (event, index) => {
    if (tabs.length <= 1) return;
    let nextIndex = null;

    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabs[nextIndex];
      handleSelectTab(targetTab.id);
      const nextBtn = document.getElementById(`tab-${targetTab.id}`);
      nextBtn?.focus();
    }
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Pular para o conteúdo principal
      </a>
      <header className="app-shell__header">
        <div className="app-shell__brand">
          <Logo className="app-shell__logo" />
          <span className="app-shell__brand-sep" aria-hidden="true" />
          <img className="app-shell__instituicao" src={logoInstituicao} alt="UNINASSAU" />
        </div>

        {tabs.length > 0 && (
          <nav className="app-shell__nav" aria-label="Navegação principal">
            <div className="app-shell__tabs" role="tablist" aria-label="Abas do painel">
              {tabs.map((tab, index) => {
                const isSelected = currentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={isSelected}
                    aria-controls={`tabpanel-${tab.id}`}
                    className={['app-shell__tab', isSelected && 'app-shell__tab--active']
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleSelectTab(tab.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        <HeaderActions />
      </header>

      <main id="main-content" className="app-shell__main" tabIndex={-1}>
        {titulo && <h1 className="sr-only">{titulo}</h1>}
        <div key={`unit-scope-${activeUnitKey}`} className="app-shell__unit-content">
          {typeof children === 'function'
            ? children({ activeTab: currentTab, setActiveTab: handleSelectTab, tabs })
            : children}
        </div>
      </main>

      <Footer />
      <TutorialGuiado />
    </div>
  );
}
