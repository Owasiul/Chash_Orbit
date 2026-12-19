"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/lib/locale";

const LOCALE_KEY = "chash-orbit-locale";

/**
 * Asks once, on a first visit, which language to use. Big buttons in both
 * scripts so a farmer who cannot read English can still choose Bengali.
 */
export function LanguagePrompt() {
  const { setLocale } = useTranslation();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    let chosen = document.cookie.includes(`${LOCALE_KEY}=`);
    try {
      chosen = chosen || localStorage.getItem(LOCALE_KEY) !== null;
    } catch {
      // storage blocked: fall back to the cookie check
    }
    if (!chosen) setOpen(true);
  }, []);

  const choose = (locale: "bn-BD" | "en") => {
    setLocale(locale);
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing without choosing keeps the current language and stops asking.
        if (!next) choose(document.documentElement.lang === "bn-BD" ? "bn-BD" : "en");
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            <span lang="bn">ভাষা বেছে নিন</span> · Choose language
          </DialogTitle>
          <DialogDescription>
            <span lang="bn">পরে উপরের বোতাম দিয়ে বদলাতে পারবেন।</span> You can change it later from the top bar.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <button
            type="button"
            lang="bn"
            onClick={() => choose("bn-BD")}
            className="as-button as-button--primary as-button--lg w-full text-lg"
          >
            বাংলা
          </button>
          <button
            type="button"
            onClick={() => choose("en")}
            className="as-button as-button--outline as-button--lg w-full text-lg"
          >
            English
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
