import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AnalysisSession from "@/components/AnalysisSession";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { BackToHomeLabel } from "@/components/back-to-home-label";

export default function CropHealthPage() {
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft className="size-4" aria-hidden="true" />
              <BackToHomeLabel />
            </Link>
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <AnalysisSession />
    </main>
  );
}
