import { useContext } from 'react';
import { ToastContext } from '@/shared/ui/Toast/ToastContext.js';

const NOOP_TOAST = {
  show: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
  dismiss: () => {},
};

export function useToastSafe() {
  const context = useContext(ToastContext);
  return context ?? NOOP_TOAST;
}
