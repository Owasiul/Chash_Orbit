"use client";

import { useTranslation } from "@/lib/locale";

/** Translated "Back to Chash Orbit" for server-rendered pages. */
export function BackToHomeLabel() {
  const { t } = useTranslation();
  return <>{t("Back to Chash Orbit")}</>;
}
