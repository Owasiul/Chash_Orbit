// Plain-language helpers for the beginner ("simple") view.
// They turn 0–100 scores and risk numbers into words a farmer can act on.
// Every string returned here is an English message key: pass it through t().

import type { Risks } from '@/lib/decision/engine';

export type ScoreTone = 'success' | 'info' | 'warning' | 'destructive';

export interface ScoreLabel {
  /** English message key, e.g. "Good fit". */
  label: string;
  tone: ScoreTone;
}

/** Word rating for a 0–100 suitability score. */
export function scoreLabel(score: number): ScoreLabel {
  if (!Number.isFinite(score)) return { label: 'Not rated', tone: 'info' };
  if (score >= 80) return { label: 'Excellent fit', tone: 'success' };
  if (score >= 65) return { label: 'Good fit', tone: 'success' };
  if (score >= 50) return { label: 'Fair fit', tone: 'warning' };
  return { label: 'Poor fit', tone: 'destructive' };
}

export type RiskKind = 'heat' | 'drought' | 'flood' | 'none';
export type RiskLevel = 'high' | 'medium' | 'low';

export interface RiskAdvice {
  kind: RiskKind;
  level: RiskLevel;
  /** English message keys. */
  headline: string;
  action: string;
  levelLabel: string;
}

const RISK_COPY: Record<Exclude<RiskKind, 'none'>, { headline: string; action: string }> = {
  heat: {
    headline: 'Very hot days may stress your crop.',
    action: 'Sow on time so the crop ripens before the hottest weeks, and water in the evening.',
  },
  drought: {
    headline: 'The soil may get too dry this season.',
    action: 'Save water: cover the soil with straw (mulch) and water at the key growth stages.',
  },
  flood: {
    headline: 'Heavy rain may flood or waterlog the field.',
    action: 'Dig drainage channels, and choose a flood-tolerant variety or a higher plot.',
  },
};

const RISK_THRESHOLD = 35;

/** The single biggest weather risk, explained with one thing to do about it. */
export function mainRisk(risks: Pick<Risks, 'heatRisk' | 'droughtRisk' | 'floodRisk'>): RiskAdvice {
  const candidates: [Exclude<RiskKind, 'none'>, number][] = [
    ['heat', risks.heatRisk],
    ['drought', risks.droughtRisk],
    ['flood', risks.floodRisk],
  ];
  const [kind, value] = candidates.reduce((max, c) => (c[1] > max[1] ? c : max));

  if (!Number.isFinite(value) || value < RISK_THRESHOLD) {
    return {
      kind: 'none',
      level: 'low',
      headline: 'No big weather risk found for this field.',
      action: 'Follow normal good farming practice and keep an eye on the weather forecast.',
      levelLabel: 'Low risk',
    };
  }

  const level: RiskLevel = value >= 60 ? 'high' : 'medium';
  return {
    kind,
    level,
    ...RISK_COPY[kind],
    levelLabel: level === 'high' ? 'High risk' : 'Medium risk',
  };
}

// ── Land area units ─────────────────────────────────────────────────────────
// A Bangladeshi bigha is 33 decimals = 1,337.8 m² (it varies by region; this
// is the standard value used by the Department of Agricultural Extension).
export type AreaUnit = 'bigha' | 'acre' | 'hectare';

export const HECTARES_PER_UNIT: Record<AreaUnit, number> = {
  bigha: 0.13378,
  acre: 0.404686,
  hectare: 1,
};

export function toHectares(value: number, unit: AreaUnit): number {
  return value * HECTARES_PER_UNIT[unit];
}

export function fromHectares(hectares: number, unit: AreaUnit): number {
  return hectares / HECTARES_PER_UNIT[unit];
}
