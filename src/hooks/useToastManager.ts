/**
 * useToastManager — Auto-dismiss toasts and provide toast actions
 */

import { useEffect, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToast, removeToast, selectToasts } from '@/store/slices/uiSlice';
import type { ToastType } from '@/types/domain';
import { TOAST_CONFIG } from '@/lib/constants';

export function useToastManager() {
  const dispatch = useAppDispatch();
  const toasts = useAppSelector(selectToasts);

  // Auto-dismiss toasts
  useEffect(() => {
    const timers: NodeJS.Timeout[] = [];

    toasts.forEach((toast) => {
      if (toast.duration) {
        const timer = setTimeout(() => {
          dispatch(removeToast(toast.id));
        }, toast.duration);
        timers.push(timer);
      }
    });

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [toasts, dispatch]);

  const showToast = useCallback(
    (type: ToastType, title: string, message: string, duration?: number) => {
      dispatch(
        addToast({
          id: uuidv4(),
          type,
          title,
          message,
          duration: duration ?? TOAST_CONFIG.defaultDurationMs,
          createdAt: new Date().toISOString(),
        })
      );
    },
    [dispatch]
  );

  const dismissToast = useCallback(
    (id: string) => {
      dispatch(removeToast(id));
    },
    [dispatch]
  );

  return { toasts, showToast, dismissToast };
}
