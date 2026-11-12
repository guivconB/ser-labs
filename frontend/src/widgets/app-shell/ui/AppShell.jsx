import { useState } from 'react';
import { useSession } from '@/entities/user';
import logoInstituicao from '@/shared/assets/brand/logo-uninassau.svg';
import { Footer } from '@/shared/ui/Footer';
import { Logo } from '@/shared/ui/Logo';
import { getTabsForPerfil } from '../model/tabsConfig.js';
import { HeaderActions } from './HeaderActions.jsx';
import './AppShell.css';

export function AppShell({ titulo, activeTab, onTabChange, children }) {
  const { user } = useSession();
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

  return (
    <div className="app-shell">
      <header className="app-shell__header">
        <div className="app-shell__brand">
          <Logo className="app-shell__logo" />
          <span className="app-shell__brand-sep" aria-hidden="true" />
          <img className="app-shell__instituicao" src={logoInstituicao} alt="UNINASSAU" />
        </div>

        {tabs.length > 0 && (
          <nav className="app-shell__nav" aria-label="Navegação principal">
            <div className="app-shell__tabs" role="tablist">
              {tabs.map((tab) => {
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

      <main className="app-shell__main">
        {titulo && <h1 className="sr-only">{titulo}</h1>}
        {typeof children === 'function'
          ? children({ activeTab: currentTab, setActiveTab: handleSelectTab, tabs })
          : children}
      </main>

      <Footer />
    </div>
  );
}
