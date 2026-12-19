"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/locale";
import { GLOSSARY, type GlossaryId } from "@/lib/glossary";

/**
 * A technical word with a tap-to-explain bubble. Works with touch (tap),
 * mouse (click) and keyboard (Enter/Space, Escape closes).
 */
export function Term({
  id,
  children,
  className,
  align = "start",
}: {
  id: GlossaryId;
  children: React.ReactNode;
  className?: string;
  /** Which edge of the word the bubble lines up with. */
  align?: "start" | "end";
}) {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLSpanElement>(null);
  const bubbleId = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className={cn("relative inline-flex items-center", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-describedby={open ? bubbleId : undefined}
        className="inline-flex items-center gap-1 underline decoration-dotted underline-offset-4 hover:decoration-solid"
      >
        {children}
        <HelpCircle className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
        <span className="sr-only">{t("What does this mean?")}</span>
      </button>
      {open && (
        <span
          id={bubbleId}
          role="tooltip"
          className={cn(
            "absolute top-full z-50 mt-1.5 w-64 max-w-[80vw] rounded-lg bg-popover p-3 text-left text-sm font-normal normal-case leading-relaxed text-popover-foreground shadow-menu",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {t(GLOSSARY[id])}
        </span>
      )}
    </span>
  );
}
