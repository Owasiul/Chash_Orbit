"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { useTranslation } from "@/lib/locale";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const { t } = useTranslation();
  const next = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? t("Switch to dark theme") : t("Switch to light theme");

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      className={cn(className)}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}
