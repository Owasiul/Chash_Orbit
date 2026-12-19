"use client";

import * as React from "react";
import { CheckCircle2, AlertTriangle, ArrowRight, Sprout, Flame, Droplets, CloudRain } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataSourceBadge } from "@/components/field-shift/DataSourceBadge";
import type { FullAnalysis } from "@/lib/store";
import { useTranslation } from "@/lib/locale";

export function VerdictCard({ analysis }: { analysis: FullAnalysis }) {
  const { t, number } = useTranslation();
  const { recommendations, rotationPlan, risks, environment } = analysis;

  // Determine next crop and following crop from rotation plan or ranked recommendations
  const firstCrop = rotationPlan.years[0]?.crop ?? recommendations[0]?.crop ?? "Pulse / Legume";
  const secondCrop = rotationPlan.years[1]?.crop ?? recommendations[1]?.crop ?? "Cereal";

  // Determine dominant environmental risk
  const { heatRisk, droughtRisk, floodRisk } = risks;
  const maxRisk = Math.max(heatRisk, droughtRisk, floodRisk);

  let riskLabel = "";
  let riskDetail = "";
  let RiskIcon = AlertTriangle;
  let riskColor = "text-amber-400";

  if (maxRisk === heatRisk && heatRisk >= 35) {
    riskLabel = t("Elevated heat stress");
    riskDetail = `${environment.temperature.heatStressDays} ${t("heat-stress days")} (${number(heatRisk)}/100)`;
    RiskIcon = Flame;
    riskColor = "text-rose-400";
  } else if (maxRisk === droughtRisk && droughtRisk >= 35) {
    riskLabel = t("Seasonal moisture deficit");
    riskDetail = `${t("soil moisture deficit")} (${number(droughtRisk)}/100)`;
    RiskIcon = Droplets;
    riskColor = "text-amber-400";
  } else if (maxRisk === floodRisk && floodRisk >= 35) {
    riskLabel = t("Monsoon flood / waterlogging");
    riskDetail = `${t("high rainfall intensity")} (${number(floodRisk)}/100)`;
    RiskIcon = CloudRain;
    riskColor = "text-cyan-400";
  } else {
    riskLabel = t("Low climate risk");
    riskDetail = `${t("stable conditions")} (${number(maxRisk)}/100)`;
    RiskIcon = CheckCircle2;
    riskColor = "text-emerald-400";
  }

  return (
    <Card className="verdict-print-card relative overflow-hidden border-border-strong bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-foreground font-medium">
          <CheckCircle2 className="size-3.5 text-foreground" />
          <span>{t("Field verdict")}</span>
        </div>
        <DataSourceBadge source={environment.overallSource} size="sm" />
      </div>

      {/* Main one-sentence verdict */}
      <div className="mt-3 text-lg font-normal leading-snug text-foreground sm:text-xl">
        <span>{t("Plant")}{" "}</span>
        <strong className="font-semibold text-foreground">{t(firstCrop)}</strong>
        <span>{" "}{t("next, then")}{" "}</span>
        <strong className="font-semibold text-emerald-300">{t(secondCrop)}</strong>
        <span>; {t("main risk:")}{" "}</span>
        <span className="font-medium text-rose-300">
          {riskLabel} ({riskDetail})
        </span>
        .
      </div>

      {/* Quick summary chips */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-subtle/50 p-2.5">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-subtle text-foreground">
            <Sprout className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground/70 font-medium">
              {t("Year 1 Next Crop")}
            </div>
            <div className="truncate text-xs font-medium text-foreground">{t(firstCrop)}</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-subtle/50 p-2.5">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-emerald-400/10 text-emerald-300">
            <ArrowRight className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground/70 font-medium">
              {t("Year 2 Next Crop")}
            </div>
            <div className="truncate text-xs font-medium text-foreground">{t(secondCrop)}</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-subtle/50 p-2.5">
          <div className={`flex size-7 shrink-0 items-center justify-center rounded-md bg-subtle/50 ${riskColor}`}>
            <RiskIcon className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground/70 font-medium">
              {t("Primary Risk")}
            </div>
            <div className="truncate text-xs font-medium text-foreground">{riskLabel}</div>
          </div>
        </div>
      </div>
    </Card>
  );
}
