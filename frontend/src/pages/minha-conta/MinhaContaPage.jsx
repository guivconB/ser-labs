import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getHomePath, useSession } from '@/entities/user';
import { CHANGE_PASSWORD_MODO, ChangePasswordForm } from '@/features/change-password';
import { isTourDisabled, resetTourState, setTourDisabled } from '@/features/tutorial-guiado';
import { env } from '@/shared/config/env.js';
import { Button } from '@/shared/ui/Button';
import { SectionHeader } from '@/shared/ui/SectionHeader';
import { useToast } from '@/shared/ui/Toast';
import { AppShell } from '@/widgets/app-shell';
import { DireitosLgpdCard } from './DireitosLgpdCard.jsx';
import { MeusDados } from './MeusDados.jsx';
import './MinhaContaPage.css';

// "Minha conta" (item Configurações do menu do perfil): dados do usuário logado e troca de senha.
// Vale para qualquer perfil. Dados não-sensíveis podem ser editados via PUT /api/users/me;
// e-mail e perfil continuam somente leitura (geridos pela Coordenação).
export function MinhaContaPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, completePasswordChange } = useSession();
  const [tutorialDesativado, setTutorialDesativado] = useState(() => isTourDisabled(user?.id));

  // As abas do header levam de volta ao painel do perfil, já na aba escolhida.
  // activeTab vazio: nenhuma aba fica marcada, porque esta tela não é uma delas.
  function handleTabChange(tab) {
    navigate(getHomePath(user.perfil), { state: { tab } });
  }

  function handlePasswordChanged() {
    // Se a sessão ainda marcava troca pendente, libera o app (igual ao /trocar-senha)
    completePasswordChange();
    toast.success('Senha alterada com sucesso!');
  }

  function handleRefazerTutorial() {
    resetTourState(user?.id);
    setTutorialDesativado(false);
    navigate(getHomePath(user?.perfil), { state: { iniciarTour: true } });
  }

  function handleAlternarTutorial() {
    const proximo = !tutorialDesativado;
    setTourDisabled(user?.id, proximo);
    setTutorialDesativado(proximo);
    toast.success(proximo ? 'Tutoriais guiados desativados.' : 'Tutoriais guiados reativados.');
  }

  return (
    <AppShell titulo="Minha conta" activeTab="" onTabChange={handleTabChange}>
      {() => (
        <div className="minha-conta">
          <SectionHeader
            title="Minha conta"
            subtitle="Confira seus dados e altere sua senha quando quiser."
          >
            {env.tutoriaisAtivos && (
              <>
                <Button type="button" variant="secondary" onClick={handleAlternarTutorial}>
                  {tutorialDesativado ? 'Ativar tutoriais' : 'Desativar tutoriais'}
                </Button>
                <Button type="button" variant="secondary" onClick={handleRefazerTutorial}>
                  Refazer tutorial
                </Button>
              </>
            )}
          </SectionHeader>

          <div className="minha-conta__colunas">
            <section className="minha-conta__cartao" aria-labelledby="titulo-meus-dados">
              <h3 id="titulo-meus-dados" className="minha-conta__cartao-titulo">
                Meus dados
              </h3>
              <MeusDados />
            </section>

            <section className="minha-conta__cartao" aria-labelledby="titulo-alterar-senha">
              <h3 id="titulo-alterar-senha" className="minha-conta__cartao-titulo">
                Alterar senha
              </h3>
              <p className="minha-conta__cartao-texto">
                Use de 8 a 72 caracteres. A nova senha precisa ser diferente da atual.
              </p>
              <ChangePasswordForm
                modo={CHANGE_PASSWORD_MODO.CONTA}
                onChanged={handlePasswordChanged}
              />
            </section>
          </div>

          <DireitosLgpdCard />
        </div>
      )}
    </AppShell>
  );
}
