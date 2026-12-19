"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  CloudRain,
  Droplets,
  Flame,
  ListChecks,
  ShieldCheck,
  Sprout,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/locale";
import type { FullAnalysis } from "@/lib/store";
import { mainRisk, scoreLabel, type ScoreTone } from "@/lib/plain-language";
import { getCropFarmingStages } from "./dashboard/farmingStages";

const TONE_ICON: Record<ScoreTone, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle2,
  info: CircleAlert,
  warning: AlertTriangle,
  destructive: XCircle,
};

/** Word + icon rating for a 0–100 score, so meaning never relies on colour alone. */
export function ScoreBadge({ score, className }: { score: number; className?: string }) {
  const { t, number } = useTranslation();
  const { label, tone } = scoreLabel(score);
  const Icon = TONE_ICON[tone];
  return (
    <Badge variant={tone} className={cn("gap-1", className)}>
      <Icon aria-hidden="true" />
      {t(label)}
      <span className="font-normal opacity-80 tabular-nums">· {number(Math.round(score))}/{number(100)}</span>
    </Badge>
  );
}

const RISK_ICON = { heat: Flame, drought: Droplets, flood: CloudRain, none: ShieldCheck } as const;

function SectionTitle({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {children}
    </h3>
  );
}

/**
 * The beginner results view: what to plant next, when, the first jobs, the
 * main weather risk and what to do about it, the 4-year plan, and other good
 * options. Technical panels live behind "Show details".
 */
export function PlanSummary({
  analysis,
  onShowFarmingSteps,
}: {
  analysis: FullAnalysis;
  onShowFarmingSteps: () => void;
}) {
  const { t, number } = useTranslation();
  const { rotationPlan, recommendations, cropCompatibility, risks, field } = analysis;

  const first = rotationPlan.years[0];
  const bestCrop = first?.crop ?? recommendations[0]?.crop;
  const compat = cropCompatibility.find((c) => c.crop === bestCrop);
  const bestScore = first?.score ?? recommendations[0]?.score ?? compat?.overallFit ?? 0;
  const plantWindow = first?.plantingSeason || compat?.plantingSeason;
  const harvestWindow = first?.harvestSeason || compat?.harvestSeason;
  const why = first?.reason || compat?.reasons?.[0] || recommendations[0]?.why;

  const firstJobs = React.useMemo(() => {
    if (!bestCrop) return [];
    const stages = getCropFarmingStages(bestCrop, field.soilType, field.irrigationType ?? "limited");
    return stages.slice(0, 2).flatMap((stage) => stage.tasks.slice(0, 2)).slice(0, 3);
  }, [bestCrop, field.soilType, field.irrigationType]);

  const risk = mainRisk(risks);
  const RiskIcon = RISK_ICON[risk.kind];
  // Rate the crops the farmer asked about first; fall back to the engine's
  // other top picks when they chose only the winning crop.
  const chosen = (field.desiredCrops ?? [])
    .filter((crop) => crop !== bestCrop)
    .map((crop) => {
      const c = cropCompatibility.find((x) => x.crop === crop);
      const r = recommendations.find((x) => x.crop === crop);
      return { crop, score: c?.overallFit ?? r?.score ?? NaN, plantingSeason: c?.plantingSeason };
    })
    .filter((x) => Number.isFinite(x.score))
    .sort((a, b) => b.score - a.score);
  const others = chosen.length
    ? chosen
    : recommendations
        .filter((r) => r.crop !== bestCrop)
        .slice(0, 3)
        .map((r) => ({ crop: r.crop, score: r.score, plantingSeason: undefined as string | undefined }));

  if (analysis.viability?.farmable === false) {
    return (
      <div role="alert" className="rounded-xl bg-critical-surface p-5 sm:p-6">
        <h3 className="text-lg font-semibold text-critical">{t("This place is not suitable for farming")}</h3>
        <p className="mt-2 text-base text-foreground">{t(analysis.viability.reason ?? "")}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Check that the pin is on farmland, not on a river, a town or a road.")}
        </p>
      </div>
    );
  }

  if (!bestCrop) {
    return (
      <Card className="px-6">
        <p className="text-base text-foreground">{t("We could not find a crop that suits this field. Try choosing more crops in step 2.")}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {analysis.viability?.warning && (
        <div role="alert" className="flex gap-3 rounded-xl bg-warning-surface p-4 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
          <p>{t(analysis.viability.warning)}</p>
        </div>
      )}

      {/* 1. The answer */}
      <Card className="gap-4 px-6">
        <p className="text-sm font-medium text-muted-foreground">{t("Best crop to plant next")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Sprout className="size-8 text-success" aria-hidden="true" />
          <span className="text-3xl font-semibold text-foreground">{t(bestCrop)}</span>
          <ScoreBadge score={bestScore} />
        </div>
        {why && <p className="text-base leading-relaxed text-foreground">{t(why)}</p>}
        {(plantWindow || harvestWindow) && (
          <dl className="grid grid-cols-2 gap-3">
            {plantWindow && (
              <div className="rounded-lg bg-subtle p-3">
                <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {t("Sow in")}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-foreground">{t(plantWindow)}</dd>
              </div>
            )}
            {harvestWindow && (
              <div className="rounded-lg bg-subtle p-3">
                <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {t("Harvest in")}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-foreground">{t(harvestWindow)}</dd>
              </div>
            )}
          </dl>
        )}
      </Card>

      {/* 2. First jobs */}
      {firstJobs.length > 0 && (
        <Card className="gap-3 px-6">
          <SectionTitle icon={ListChecks}>{t("What to do first")}</SectionTitle>
          <ol className="space-y-2.5">
            {firstJobs.map((job, i) => (
              <li key={job} className="flex gap-3 text-base leading-relaxed text-foreground">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-subtle text-sm font-semibold tabular-nums">
                  {number(i + 1)}
                </span>
                <span>{t(job)}</span>
              </li>
            ))}
          </ol>
          <Button variant="outline" onClick={onShowFarmingSteps} className="self-start">
            {t("See all farming steps")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </Card>
      )}

      {/* 3. Main risk */}
      <Card className="gap-3 px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle icon={RiskIcon}>{t("Main weather risk")}</SectionTitle>
          <Badge variant={risk.level === "high" ? "destructive" : risk.level === "medium" ? "warning" : "success"}>
            {t(risk.levelLabel)}
          </Badge>
        </div>
        <p className="text-base text-foreground">{t(risk.headline)}</p>
        <p className="rounded-lg bg-subtle p-3 text-base text-foreground">
          <span className="font-semibold">{t("What you can do:")}</span> {t(risk.action)}
        </p>
      </Card>

      {/* 4. Four-year plan */}
      {rotationPlan.years.length > 0 && (
        <Card className="gap-3 px-6">
          <SectionTitle icon={CalendarDays}>{t("Your 4-year crop plan")}</SectionTitle>
          <p className="text-sm text-muted-foreground">
            {t("Changing crops each year keeps the soil healthy and lowers pests and disease.")}
          </p>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {rotationPlan.years.map((y) => (
              <li key={y.year} className="rounded-lg bg-subtle p-3">
                <p className="text-sm text-muted-foreground">{t("Year {year}", { year: number(y.year) })}</p>
                <p className="mt-0.5 text-lg font-semibold text-foreground">{t(y.crop)}</p>
                {y.plantingSeason && (
                  <p className="text-sm text-muted-foreground">
                    {t("Sow in")} {t(y.plantingSeason)}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {/* 5. Other options */}
      {others.length > 0 && (
        <Card className="gap-3 px-6">
          <SectionTitle icon={Sprout}>
            {chosen.length ? t("How your other crops rate") : t("Other good choices")}
          </SectionTitle>
          <ul className="divide-y divide-border">
            {others.map((r) => (
              <li key={r.crop} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  <span className="block text-base font-medium text-foreground">{t(r.crop)}</span>
                  {r.plantingSeason && (
                    <span className="block text-sm text-muted-foreground">
                      {t("Sow in")} {t(r.plantingSeason)}
                    </span>
                  )}
                </span>
                <ScoreBadge score={r.score} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
