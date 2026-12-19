"use client";

import * as React from "react";
import { CheckCircle2, MapPin, PencilLine, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/locale";
import { createPolygonFeature, createPresetField, validatePolygon } from "@/lib/polygon";
import { fromHectares, toHectares, type AreaUnit } from "@/lib/plain-language";
import type { GeoResult } from "@/lib/location";
import type { PolygonData } from "@/lib/store";

const UNITS: { id: AreaUnit; label: string }[] = [
  { id: "bigha", label: "Bigha" },
  { id: "acre", label: "Acre" },
  { id: "hectare", label: "Hectare" },
];

/** Builds a square field of the given size centred on a point. */
export function squareFieldAround(lat: number, lng: number, areaHa: number): PolygonData | null {
  const coords = createPresetField(lng, lat, areaHa);
  const feature = createPolygonFeature(coords);
  const result = validatePolygon(feature);
  if (!result.valid || !result.centroid || !result.bbox) return null;
  return {
    coordinates: coords,
    areaHa: result.areaHa,
    areaAcres: result.areaAcres,
    centroid: result.centroid,
    bbox: result.bbox,
    geojson: feature,
  };
}

/**
 * Step 1 helper below the map. Without a pin it explains the three ways to
 * find the field; with a pin it offers the easy path (a plot of the size the
 * farmer already knows) before the harder one (drawing the exact outline).
 */
export function FieldSetupCard({
  selected,
  activePolygon,
  onUsePlot,
  onChangeField,
  onContinue,
}: {
  selected: GeoResult | null;
  activePolygon: PolygonData | null;
  onUsePlot: (polygon: PolygonData) => void;
  onChangeField: () => void;
  onContinue: () => void;
}) {
  const { t, number } = useTranslation();
  const [size, setSize] = React.useState("1");
  const [unit, setUnit] = React.useState<AreaUnit>("bigha");
  const [error, setError] = React.useState<string | null>(null);

  if (activePolygon) {
    const bigha = fromHectares(activePolygon.areaHa, "bigha");
    return (
      <div className="flex flex-col gap-3 rounded-xl bg-success-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">{t("Your field is marked")}</p>
            <p className="text-sm text-muted-foreground">
              {t("About {bigha} bigha ({ha} hectare)", {
                bigha: number(bigha, { maximumFractionDigits: 1 }),
                ha: number(activePolygon.areaHa, { maximumFractionDigits: 2 }),
              })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={onChangeField}>
            {t("Change field")}
          </Button>
          <Button onClick={onContinue}>{t("Next: about your farm")}</Button>
        </div>
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="rounded-xl bg-card p-4 shadow-card">
        <p className="font-semibold text-foreground">{t("Find your field in one of three ways")}</p>
        <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
          <li>{t("Tap “My location” if you are standing in the field.")}</li>
          <li>{t("Type the name of your village, union or upazila in the search box.")}</li>
          <li>{t("Or tap your field on the map.")}</li>
        </ul>
      </div>
    );
  }

  const handleUsePlot = () => {
    const value = Number(size.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) {
      setError(t("Enter your field size as a number, for example 2."));
      return;
    }
    const plot = squareFieldAround(selected.latitude, selected.longitude, toHectares(value, unit));
    if (!plot) {
      setError(t("That size is too small or too large. Try a size between 0.1 and 1,000."));
      return;
    }
    setError(null);
    onUsePlot(plot);
  };

  return (
    <div className="space-y-4 rounded-xl bg-card p-4 shadow-card">
      <div className="flex items-start gap-3">
        <MapPin className="mt-0.5 size-5 shrink-0 text-foreground" aria-hidden="true" />
        <div>
          <p className="font-semibold text-foreground">{t("Is the pin on your field?")}</p>
          <p className="text-sm text-muted-foreground">
            {t("If not, tap the right spot on the map. Then tell us how big your field is.")}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="field-size" className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Ruler className="size-4" aria-hidden="true" />
          {t("How big is your field?")}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="field-size"
            inputMode="decimal"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "field-size-error" : undefined}
            className="h-11 w-24 rounded-lg border border-input bg-background px-3 text-base tabular-nums text-foreground focus:border-ring focus-visible:outline-2 focus-visible:outline-ring"
          />
          <div role="radiogroup" aria-label={t("Unit")} className="flex gap-1 rounded-full bg-subtle p-1">
            {UNITS.map((u) => (
              <button
                key={u.id}
                type="button"
                role="radio"
                aria-checked={unit === u.id}
                onClick={() => setUnit(u.id)}
                className={cn(
                  "h-9 rounded-full px-3.5 text-sm font-medium transition-colors",
                  unit === u.id
                    ? "bg-background text-foreground shadow-[var(--as-elevation-shadow-drop-1)]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(u.label)}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p id="field-size-error" role="alert" className="text-sm text-critical">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button size="lg" onClick={handleUsePlot} className="sm:w-auto">
          {t("Use this size around the pin")}
        </Button>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <PencilLine className="size-4 shrink-0" aria-hidden="true" />
          {t("Or tap “Draw Field” on the map to trace the exact edges.")}
        </p>
      </div>
    </div>
  );
}
