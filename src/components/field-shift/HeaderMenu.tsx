"use client";

import * as React from "react";
import Link from "next/link";
import { Leaf, Menu, Moon, Printer, RotateCcw, Share2, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/lib/theme";
import { useTranslation } from "@/lib/locale";
import type { FullAnalysis } from "@/lib/store";
import { mainRisk } from "@/lib/plain-language";

type T = (message: string, values?: Record<string, string | number>) => string;

/** Short plain-text summary of a plan, for WhatsApp, SMS or copying. */
export function buildShareText(analysis: FullAnalysis, t: T): string {
  const first = analysis.rotationPlan.years[0];
  const best = first?.crop ?? analysis.recommendations[0]?.crop;
  const place = analysis.field.locationName || analysis.field.name;
  const lines = [t("Chash Orbit crop plan for {place}", { place })];
  if (analysis.viability?.farmable === false) {
    lines.push(t("This place is not suitable for farming"));
  } else if (best) {
    lines.push(`${t("Best crop to plant next")}: ${t(best)}`);
    if (first?.plantingSeason) lines.push(`${t("Sow in")}: ${t(first.plantingSeason)}`);
    lines.push(`${t("Main weather risk")}: ${t(mainRisk(analysis.risks).headline)}`);
    const years = analysis.rotationPlan.years.map((y) => t(y.crop)).join(" → ");
    if (years) lines.push(`${t("Your 4-year crop plan")}: ${years}`);
  }
  return lines.join("\n");
}

/**
 * Header actions for beginners: language stays visible as a labelled button,
 * everything else sits in one "Menu" with words, not bare icons.
 */
export function HeaderMenu({
  analysis,
  onPrint,
  onStartOver,
  canStartOver,
}: {
  analysis: FullAnalysis | null;
  onPrint: () => void;
  onStartOver: () => void;
  canStartOver: boolean;
}) {
  const { t, locale, setLocale } = useTranslation();
  const [theme, setTheme] = useTheme();
  const [status, setStatus] = React.useState("");

  const share = async () => {
    if (!analysis) return;
    const text = buildShareText(analysis, t);
    try {
      if (navigator.share) {
        await navigator.share({ title: t("Chash Orbit"), text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus(t("Plan copied. Paste it into WhatsApp or a message."));
    } catch (error) {
      if ((error as Error).name !== "AbortError") setStatus(t("Could not share the plan on this device."));
    }
  };

  React.useEffect(() => {
    if (!status) return;
    const id = window.setTimeout(() => setStatus(""), 4000);
    return () => window.clearTimeout(id);
  }, [status]);

  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setLocale(locale === "bn-BD" ? "en" : "bn-BD")}
        lang={locale === "bn-BD" ? "en" : "bn"}
      >
        {locale === "bn-BD" ? "English" : "বাংলা"}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" aria-label={t("Menu")}>
            <Menu className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t("Menu")}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuItem asChild className="min-h-11 text-base">
            <Link href="/crop-health">
              <Leaf aria-hidden="true" />
              {t("Check a sick plant")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 text-base" disabled={!analysis} onSelect={() => void share()}>
            <Share2 aria-hidden="true" />
            {t("Share my plan")}
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 text-base" disabled={!analysis} onSelect={onPrint}>
            <Printer aria-hidden="true" />
            {t("Print / Save PDF")}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 text-base"
            onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            {theme === "dark" ? t("Light screen") : t("Dark screen")}
          </DropdownMenuItem>
          {canStartOver && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11 text-base" variant="destructive" onSelect={onStartOver}>
                <RotateCcw aria-hidden="true" />
                {t("Start over")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <p role="status" aria-live="polite" className={status ? "sr-only sm:not-sr-only sm:absolute sm:right-4 sm:top-16 sm:rounded-lg sm:bg-background sm:px-3 sm:py-2 sm:text-sm sm:shadow-menu" : "sr-only"}>
        {status}
      </p>
    </div>
  );
}
