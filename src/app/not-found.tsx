'use client';

import Link from 'next/link';
import { useTranslation } from '@/lib/locale';

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm font-medium tabular-nums text-muted-foreground">404</p>
      <h1 className="text-3xl font-semibold text-foreground">{t('errors.not-found')}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {t('errors.page-not-found-description')}
      </p>
      <Link
        href="/"
        className="as-button as-button--outline as-button--sm"
      >
        {t('common.return-to-home')}
      </Link>
    </main>
  );
}
