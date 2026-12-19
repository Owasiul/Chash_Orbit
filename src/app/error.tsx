'use client';

import { useEffect } from 'react';
import { useTranslation } from '@/lib/locale';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error('Application rendering failed:', error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-semibold text-foreground">{t('errors.something-went-wrong')}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {t('errors.unexpected-error-description')}
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="as-button as-button--outline as-button--sm"
      >
        {t('common.try-again')}
      </button>
    </main>
  );
}
