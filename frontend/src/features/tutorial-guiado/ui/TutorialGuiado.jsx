import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ACTIONS, EVENTS, Joyride, STATUS } from 'react-joyride';
import { useSession } from '@/entities/user';
import { env } from '@/shared/config/env.js';
import { getCookieConsent } from '@/shared/lib';
import { hasSeenTour, isTourDisabled, saveTourState } from '../model/tourStorage.js';
import { getTourSteps } from '../model/toursConfig.js';
import './TutorialGuiado.css';

const LOCALE_PT_BR = {
  back: 'Voltar',
  close: 'Fechar',
  last: 'Concluir',
  next: 'Avançar',
  nextWithProgress: 'Avançar ({current} de {total})',
  open: 'Abrir tutorial',
  skip: 'Pular',
};

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function TutorialGuiado() {
  const { user, isAuthenticated } = useSession();
  const userId = user?.id;
  const userPerfil = user?.perfil;
  const mustChangePassword = Boolean(user?.must_change_password);
  const location = useLocation();
  const [consentVersion, setConsentVersion] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [dismissedForRun, setDismissedForRun] = useState(false);

  const forceStart = Boolean(location.state?.iniciarTour);

  useEffect(() => {
    function handleConsentSaved() {
      setConsentVersion((v) => v + 1);
    }
    window.addEventListener('serlabs:cookie-consent-saved', handleConsentSaved);
    return () => window.removeEventListener('serlabs:cookie-consent-saved', handleConsentSaved);
  }, []);

  const steps = useMemo(() => {
    if (!userPerfil) return [];
    return getTourSteps(userPerfil);
  }, [userPerfil]);

  const lgpdOk = useMemo(() => {
    void consentVersion;
    return Boolean(getCookieConsent());
  }, [consentVersion]);

  const shouldRun = useMemo(() => {
    if (!env.tutoriaisAtivos) return false;
    if (!isAuthenticated || !userId || mustChangePassword) return false;
    if (steps.length === 0 || dismissedForRun) return false;
    if (forceStart) return true;
    if (!lgpdOk || isTourDisabled(userId)) return false;
    return !hasSeenTour(userId);
  }, [
    dismissedForRun,
    forceStart,
    isAuthenticated,
    lgpdOk,
    mustChangePassword,
    steps.length,
    userId,
  ]);

  const handleEvent = useCallback(
    (data) => {
      const { action, index, status, type } = data;

      if (status === STATUS.FINISHED || status === STATUS.SKIPPED || action === ACTIONS.CLOSE) {
        if (userId) {
          saveTourState(userId, {
            concluido: status === STATUS.FINISHED,
            pulado: status === STATUS.SKIPPED || action === ACTIONS.CLOSE,
          });
        }
        setDismissedForRun(true);
        setStepIndex(0);
        return;
      }

      if (type === EVENTS.TARGET_NOT_FOUND) {
        const nextIndex = index + 1;
        if (nextIndex >= steps.length) {
          if (userId) {
            saveTourState(userId, { concluido: true, pulado: false });
          }
          setDismissedForRun(true);
          setStepIndex(0);
        } else {
          setStepIndex(nextIndex);
        }
        return;
      }

      if (type === EVENTS.STEP_AFTER) {
        const nextIndex = index + (action === ACTIONS.PREV ? -1 : 1);
        setStepIndex(Math.max(0, nextIndex));
      }
    },
    [steps.length, userId],
  );

  if (!shouldRun) return null;

  const reducedMotion = prefersReducedMotion();

  return (
    <Joyride
      continuous
      run={shouldRun}
      stepIndex={stepIndex}
      steps={steps}
      scrollToFirstStep={!reducedMotion}
      onEvent={handleEvent}
      locale={LOCALE_PT_BR}
      options={{
        showProgress: true,
        buttons: ['back', 'close', 'primary', 'skip'],
        scrollDuration: reducedMotion ? 0 : 300,
        zIndex: 1200,
        backgroundColor: 'var(--color-surface)',
        textColor: 'var(--color-text)',
        primaryColor: 'var(--color-brand-deep)',
        arrowColor: 'var(--color-surface)',
        overlayColor: 'rgba(15, 23, 42, 0.55)',
      }}
      styles={{
        tooltip: {
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--color-border)',
          boxShadow: 'var(--shadow-soft)',
          fontSize: 'calc(14px * var(--a11y-font-scale, 1))',
          maxWidth: 'min(380px, calc(100vw - 24px))',
        },
        tooltipTitle: {
          fontSize: 'calc(16px * var(--a11y-font-scale, 1))',
          fontWeight: 700,
          color: 'var(--color-text)',
        },
        buttonPrimary: {
          backgroundColor: 'var(--color-brand-deep)',
          color: 'var(--color-surface)',
          borderRadius: 'var(--radius-pill)',
        },
        buttonBack: {
          color: 'var(--color-text)',
        },
        buttonSkip: {
          color: 'var(--color-text-muted)',
        },
      }}
    />
  );
}
