"use client";

import * as React from "react";
import { Calendar, Sprout, ArrowRight, ShieldCheck, Droplets, Sun, Coins } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { FullAnalysis } from "@/lib/store";
import { useTranslation } from "@/lib/locale";
import { Term } from "@/components/ui/term";

function RotationScoreChip({
  label,
  score,
  icon,
  color,
}: {
  label: string;
  score: number;
  icon: React.ReactNode;
  color: "emerald" | "cyan" | "amber" | "violet";
}) {
  const { t, number } = useTranslation();
  const colorMap = {
    emerald: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
    cyan: "border-cyan-400/30 bg-cyan-400/10 text-cyan-200",
    amber: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    violet: "border-violet-400/30 bg-violet-400/10 text-violet-200",
  };

  return (
    <div className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs tabular-nums", colorMap[color])}>
      {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: "size-3 shrink-0" })}
      <span className="text-xs font-medium">{t(label)}</span>
      <span className="font-semibold">{number(score)}</span>
    </div>
  );
}

export function RotationTimelineSection({ analysis }: { analysis: FullAnalysis }) {
  const { t, number } = useTranslation();
  const { rotationPlan } = analysis;
  const years = rotationPlan.years ?? [];

  return (
    <Card className="border-border bg-card/50 p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-foreground font-medium">
          <Calendar className="size-3.5 text-foreground" />
          <span>{t("4-year rotation plan")}</span>
        </div>
        <div className="tabular-nums text-sm font-light text-foreground">
          <Term id="plan-score" align="end">{t("Plan Score:")}</Term> <strong className="font-normal text-lg">{number(rotationPlan.overallScore)}</strong>/100
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {t("Alternates nitrogen-fixing legumes with cereals to restore soil fertility, prevent disease carryover, and maintain income stability.")}
      </p>

      {/* Rotation Sub-Scores */}
      <div className="flex flex-wrap items-center gap-2">
        <RotationScoreChip label="Soil" score={rotationPlan.soilScore} icon={<Sprout />} color="emerald" />
        <RotationScoreChip label="Water" score={rotationPlan.waterScore} icon={<Droplets />} color="cyan" />
        <RotationScoreChip label="Climate" score={rotationPlan.climateScore} icon={<Sun />} color="amber" />
        <RotationScoreChip label="Income" score={rotationPlan.incomeScore} icon={<Coins />} color="violet" />
      </div>

      {/* 4 Years Timeline Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {years.map((y, idx) => {
          const isLegume = /lentil|chickpea|mung|pea|bean|soybean|gram|pigeon/i.test(y.crop);
          return (
            <div
              key={y.year}
              className={cn(
                "relative rounded-lg border p-3.5 flex flex-col justify-between transition-colors",
                isLegume
                  ? "border-emerald-400/30 bg-emerald-400/[0.04]"
                  : "border-cyan-400/20 bg-cyan-400/[0.02]"
              )}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-foreground font-semibold">
                    {t("Year {year}", { year: y.year })}
                  </span>
                  <span className="tabular-nums text-lg font-semibold text-foreground/90">
                    {number(y.score)}
                  </span>
                </div>

                <div className="mt-2">
                  <div className="text-base font-medium text-foreground">{t(y.crop)}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs tabular-nums",
                        isLegume
                          ? "border-emerald-400/40 text-emerald-300 bg-emerald-400/10"
                          : "border-cyan-400/40 text-cyan-300 bg-cyan-400/10"
                      )}
                    >
                      {isLegume ? t("Nitrogen Fixer") : t("Cereal / Depleter")}
                    </Badge>
                    {y.irrigationLevel && (
                      <Badge variant="outline" className="border-border text-xs tabular-nums capitalize">
                        {t(y.irrigationLevel)}
                      </Badge>
                    )}
                  </div>
                </div>

                {y.plantingSeason && y.harvestSeason && (
                  <div className="mt-2 text-xs text-muted-foreground tabular-nums">
                    {t("Plant:")} {t(y.plantingSeason)} · {t("Harvest:")} {t(y.harvestSeason)}
                  </div>
                )}

                {y.coverCrop && (
                  <div className="mt-2 rounded bg-subtle border border-border px-2 py-1 text-xs text-foreground tabular-nums">
                    {t("Cover Crop:")} {t(y.coverCrop)}
                  </div>
                )}
              </div>

              {y.reason && (
                <div className="mt-3 border-t border-border pt-2 text-xs text-foreground/75 leading-relaxed">
                  {t(y.reason)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
