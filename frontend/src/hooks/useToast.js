import { useUiStore } from '@/store/uiStore'

export function useToast() {
  const pushToast = useUiStore((s) => s.pushToast)
  return {
    success: (message, title = 'Success') => pushToast({ type: 'success', title, message }),
    error: (message, title = 'Something went wrong') => pushToast({ type: 'error', title, message }),
    info: (message, title) => pushToast({ type: 'info', title, message }),
    warning: (message, title = 'Heads up') => pushToast({ type: 'warning', title, message }),
  }
}
