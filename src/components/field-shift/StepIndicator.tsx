"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/locale";

export type StepId = 1 | 2 | 3;

export const STEPS: { id: StepId; title: string; anchor: string }[] = [
  { id: 1, title: "Your field", anchor: "step-field" },
  { id: 2, title: "Your farm", anchor: "step-farm" },
  { id: 3, title: "Your plan", anchor: "step-plan" },
];

/**
 * Three-step progress bar for the beginner flow. Steps before `current` are
 * done; tapping a step scrolls to its section.
 */
export function StepIndicator({ current, done }: { current: StepId; done: Record<StepId, boolean> }) {
  const { t, number } = useTranslation();

  const goTo = (anchor: string) => {
    const el = document.getElementById(anchor);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.focus({ preventScroll: true });
  };

  return (
    <nav aria-label={t("Steps")} className="no-print">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((step) => {
          const isCurrent = step.id === current;
          const isDone = done[step.id] && !isCurrent;
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => goTo(step.anchor)}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex min-h-14 w-full flex-col items-center gap-1 rounded-xl px-2 py-2 text-center transition-colors sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left",
                  isCurrent
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-foreground shadow-card hover:bg-subtle",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                    isCurrent
                      ? "bg-primary-foreground text-primary"
                      : isDone
                        ? "bg-success text-background"
                        : "bg-subtle text-muted-foreground",
                  )}
                >
                  {isDone ? <Check className="size-4" aria-hidden="true" /> : number(step.id)}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight sm:text-base">{t(step.title)}</span>
                  <span
                    className={cn(
                      "hidden text-xs sm:block",
                      isCurrent ? "text-primary-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {isDone ? t("Done") : isCurrent ? t("Do this now") : t("Next")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
