"use client";

import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/locale';

// 'derived' = computed from a NASA source via a model (e.g. soil moisture
// derived from POWER precipitation + water-balance). This is distinct from
// 'demo' (no NASA source at all) and from 'live' (directly measured by NASA).
export type DataSource = 'live' | 'cached' | 'demo' | 'derived' | 'unavailable';

const STYLES: Record<DataSource, { label: string; dot: string; text: string; bg: string }> = {
  live: {
    label: 'LIVE NASA DATA',
    dot: 'bg-emerald-400',
    text: 'text-emerald-300',
    bg: 'bg-emerald-500/10 border-emerald-500/30',
  },
  cached: {
    label: 'CACHED DATA',
    dot: 'bg-primary',
    text: 'text-foreground',
    bg: 'bg-subtle border-border-strong',
  },
  derived: {
    label: 'DERIVED ESTIMATE',
    dot: 'bg-sky-400',
    text: 'text-sky-300',
    bg: 'bg-sky-500/10 border-sky-500/30',
  },
  unavailable: {
    label: 'DATA UNAVAILABLE',
    dot: 'bg-muted-foreground',
    text: 'text-muted-foreground',
    bg: 'bg-subtle border-border',
  },
  demo: {
    label: 'DEMO DATA',
    dot: 'bg-rose-400',
    text: 'text-rose-300',
    bg: 'bg-rose-500/10 border-rose-500/30',
  },
};

interface Props {
  source: DataSource;
  size?: 'sm' | 'md';
  className?: string;
  showLabel?: boolean;
}

export function DataSourceBadge({ source, size = 'md', className, showLabel = true }: Props) {
  const { t } = useTranslation();
  const s = STYLES[source] ?? STYLES.demo; // safe fallback so we never crash
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-xs',
        s.bg,
        s.text,
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        {source === 'live' && (
          <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75', s.dot)} />
        )}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', s.dot)} />
      </span>
      {showLabel && <span>{t(s.label)}</span>}
    </span>
  );
}
