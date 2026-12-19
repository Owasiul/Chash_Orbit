"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Activity, AlertCircle, BarChart3, Check, Compass, Loader2, MapPin, MessageCircle, Printer, RotateCcw, Share2, SlidersHorizontal, Sprout } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useAppStore, type DashboardTab, type FullAnalysis } from "@/lib/store";
import { useTranslation } from "@/lib/locale";
import { formatArea, type PolygonValidationResult } from "@/lib/polygon";
import { formatLatLng } from "@/lib/location";
import { VerdictCard } from "./VerdictCard";
import { PlanSummary } from "./PlanSummary";
import { StepIndicator, type StepId } from "./StepIndicator";
import { FieldSetupCard } from "./FieldSetupCard";
import { HeaderMenu, buildShareText } from "./HeaderMenu";
import { LanguagePrompt } from "./LanguagePrompt";
import { useBooleanPreference, SHOW_DETAILS_KEY } from "@/lib/preferences";
import { RankedCropsSection } from "./RankedCropsSection";
import { RotationTimelineSection } from "./RotationTimelineSection";
import { FarmerProfileForm } from "./FarmerProfileForm";
import { LocationSearch } from "./LocationSearch";
import Image from "next/image";

// Dynamically import heavy interactive panels to keep initial bundle ultra fast
const PolygonMap = dynamic(
  () => import("@/components/field-shift/PolygonMap").then((m) => m.PolygonMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full items-center justify-center rounded-2xl border border-border bg-card">
        <div className="flex flex-col items-center gap-2 text-muted-foreground tabular-nums text-xs">
          <Loader2 className="size-6 animate-spin text-foreground" />
          <span>Loading map…</span>
        </div>
      </div>
    ),
  },
);

const SignalsPanel = dynamic(
  () =>
    import("@/components/field-shift/dashboard/SignalsPanel").then(
      (m) => m.SignalsPanel,
    ),
  { ssr: false },
);

const CropWorkspace = dynamic(
  () =>
    import("@/components/field-shift/dashboard/CropWorkspace").then(
      (m) => m.CropWorkspace,
    ),
  { ssr: false },
);

const ComparePanel = dynamic(
  () =>
    import("@/components/field-shift/dashboard/ComparePanel").then(
      (m) => m.ComparePanel,
    ),
  { ssr: false },
);

const ScenarioPanel = dynamic(
  () =>
    import("@/components/field-shift/dashboard/ScenarioPanel").then(
      (m) => m.ScenarioPanel,
    ),
  { ssr: false },
);

const LearnPanel = dynamic(
  () =>
    import("@/components/field-shift/dashboard/LearnPanel").then(
      (m) => m.LearnPanel,
    ),
  { ssr: false },
);

const FloatingAdvisorChat = dynamic(
  () =>
    import("@/components/field-shift/FloatingAdvisorChat").then(
      (m) => m.FloatingAdvisorChat,
    ),
  { ssr: false },
);

// Must match ADVISOR_EVENT in FloatingAdvisorChat (kept here so the chat
// bundle stays lazily loaded).
const ADVISOR_EVENT = "chash:ask-advisor";
const askAdvisor = (prompt?: string) =>
  window.dispatchEvent(new CustomEvent(ADVISOR_EVENT, { detail: { prompt } }));

const GLOBAL_INIT_LAT = 15;
const GLOBAL_INIT_LNG = 15;
const GLOBAL_INIT_ZOOM = 1.0;
const FOCUSED_FIELD_ZOOM = 15;

const RESULT_TABS = [
  { id: "field", label: "Plan details", icon: Compass },
  { id: "signals", label: "Weather & soil", icon: Activity },
  { id: "workspace", label: "Farming steps", icon: Sprout },
  { id: "compare", label: "Compare crops", icon: BarChart3 },
] as const satisfies readonly {
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[];

// Popular farming districts, so a farmer can jump close to home quickly.
const POPULAR_PLACES = [
  { name: "Rajshahi, Bangladesh", label: "Rajshahi", lat: 24.3745, lng: 88.6042, country: "Bangladesh" },
  { name: "Rangpur, Bangladesh", label: "Rangpur", lat: 25.7439, lng: 89.2752, country: "Bangladesh" },
  { name: "Bogura, Bangladesh", label: "Bogura", lat: 24.8465, lng: 89.3773, country: "Bangladesh" },
  { name: "Mymensingh, Bangladesh", label: "Mymensingh", lat: 24.7471, lng: 90.4203, country: "Bangladesh" },
  { name: "Jashore, Bangladesh", label: "Jashore", lat: 23.1664, lng: 89.2081, country: "Bangladesh" },
  { name: "Barishal, Bangladesh", label: "Barishal", lat: 22.701, lng: 90.3535, country: "Bangladesh" },
];

const LOADING_STEPS = [
  "Finding your field",
  "Checking weather and rainfall",
  "Choosing the best crops",
];

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.focus({ preventScroll: true });
}

function AnalyzingCard() {
  const { t } = useTranslation();
  const [stepIndex, setStepIndex] = React.useState(0);
  React.useEffect(() => {
    const id = window.setInterval(
      () => setStepIndex((i) => Math.min(i + 1, LOADING_STEPS.length - 1)),
      3500,
    );
    return () => window.clearInterval(id);
  }, []);

  return (
    <Card className="gap-5 px-6" aria-busy="true">
      <div role="status" aria-live="polite" className="flex items-center gap-3">
        <Loader2 className="size-6 animate-spin text-foreground" aria-hidden="true" />
        <div>
          <p className="text-base font-semibold text-foreground">{t("Making your plan…")}</p>
          <p className="text-sm text-muted-foreground">{t("This takes about 10 to 20 seconds.")}</p>
        </div>
      </div>
      <ol className="space-y-2">
        {LOADING_STEPS.map((label, i) => (
          <li key={label} className="flex items-center gap-2.5 text-base">
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full",
                i < stepIndex ? "bg-success text-background" : i === stepIndex ? "bg-primary text-primary-foreground" : "bg-subtle",
              )}
            >
              {i < stepIndex ? <Check className="size-3.5" aria-hidden="true" /> : i === stepIndex ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
            </span>
            <span className={i <= stepIndex ? "text-foreground" : "text-muted-foreground"}>{t(label)}</span>
          </li>
        ))}
      </ol>
      <div className="space-y-3">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </Card>
  );
}

export function SinglePageDashboard() {
  const { locale, t } = useTranslation();
  const analysis = useAppStore((s) => s.analysis);
  const view = useAppStore((s) => s.view);
  const dashboardTab = useAppStore((s) => s.dashboardTab);
  const setDashboardTab = useAppStore((s) => s.setDashboardTab);
  const activePolygon = useAppStore((s) => s.activePolygon);
  const setActivePolygon = useAppStore((s) => s.setActivePolygon);
  const selected = useAppStore((s) => s.selected);
  const setSelected = useAppStore((s) => s.setSelected);
  const runAnalysis = useAppStore((s) => s.runAnalysis);
  const retryAnalysis = useAppStore((s) => s.retryAnalysis);
  const analysisError = useAppStore((s) => s.analysisError);
  const clearAnalysisError = useAppStore((s) => s.clearAnalysisError);
  const reset = useAppStore((s) => s.reset);
  const [showDetails, setShowDetails] = useBooleanPreference(SHOW_DETAILS_KEY, false);
  const activeResultTab =
    RESULT_TABS.find((tab) => tab.id === dashboardTab)?.id ?? "field";

  const resultsRef = React.useRef<HTMLDivElement | null>(null);

  // Restore the last field and plan saved in this browser (after mount, so the
  // server render and first client render match).
  React.useEffect(() => {
    void useAppStore.persist.rehydrate();
  }, []);

  const isAnalyzing = view === "analyzing";
  const hasField = Boolean(activePolygon);
  const currentStep: StepId = analysis && !isAnalyzing ? 3 : hasField ? 2 : 1;
  const stepsDone: Record<StepId, boolean> = { 1: hasField, 2: Boolean(analysis), 3: Boolean(analysis) };

  const mapLat = activePolygon?.centroid[1] ?? selected?.latitude ?? GLOBAL_INIT_LAT;
  const mapLng = activePolygon?.centroid[0] ?? selected?.longitude ?? GLOBAL_INIT_LNG;
  const mapZoom = activePolygon || selected ? FOCUSED_FIELD_ZOOM : GLOBAL_INIT_ZOOM;

  // Scroll to the plan when it is ready (and to the error if it failed).
  React.useEffect(() => {
    if ((analysis && view === "dashboard") || analysisError) {
      const id = window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
      return () => window.clearTimeout(id);
    }
  }, [analysis, view, analysisError]);

  const handlePolygonChange = React.useCallback(
    (res: PolygonValidationResult | null, feature: any) => {
      if (res && res.valid && feature) {
        const coords = feature.geometry.coordinates?.[0] as [number, number][];
        setActivePolygon({
          coordinates: coords,
          areaHa: res.areaHa,
          areaAcres: res.areaAcres,
          centroid: res.centroid,
          bbox: res.bbox,
          geojson: feature,
        });
      } else {
        setActivePolygon(null);
      }
    },
    [setActivePolygon],
  );

  const handlePlaceJump = (place: (typeof POPULAR_PLACES)[number]) => {
    setActivePolygon(null);
    setSelected({
      id: 0,
      name: place.name,
      latitude: place.lat,
      longitude: place.lng,
      country: place.country,
      countryCode: "BD",
      featureCode: "PPL",
    });
  };

  const handleMapPick = (point: { latitude: number; longitude: number }) => {
    setActivePolygon(null);
    setSelected({
      id: Date.now(),
      name: formatLatLng(point.latitude, point.longitude),
      latitude: point.latitude,
      longitude: point.longitude,
      country: "",
      countryCode: "",
      featureCode: "PPL",
    });
  };

  // The form saves the answers to the store, then calls this. A marked field
  // is required (the button is disabled without one), so there is no
  // fallback location.
  const handleProfileFormAnalyze = () => {
    const currentInputs = useAppStore.getState().inputs;
    if (!activePolygon || !currentInputs) return;
    const locName = selected?.name || t("My field ({area})", { area: formatArea(activePolygon.areaHa) });
    runAnalysis(
      {
        ...currentInputs,
        latitude: activePolygon.centroid[1],
        longitude: activePolygon.centroid[0],
        area: activePolygon.areaHa,
        areaUnit: "hectares",
        polygon: activePolygon.coordinates,
      },
      { locationName: locName, country: selected?.country || undefined, locale },
    );
  };

  const handlePrint = () => window.print();

  const handleShare = async () => {
    if (!analysis) return;
    const text = buildShareText(analysis, t);
    try {
      if (navigator.share) await navigator.share({ title: t("Chash Orbit"), text });
      else await navigator.clipboard.writeText(text);
    } catch {
      // cancelled or unavailable: nothing to do
    }
  };

  const openDetailsTab = (tab: DashboardTab) => {
    setShowDetails(true);
    setDashboardTab(tab);
    window.setTimeout(() => scrollToId("plan-details"), 50);
  };

  const formBlockedReason = hasField ? null : t("Mark your field in step 1 first.");

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground selection:bg-subtle">
      <LanguagePrompt />

      {/* ── TOP BAR ───────────────────────────────────────────────────── */}
      <header className="no-print sticky top-0 z-50 border-b border-border bg-background/90 px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image
              src="/Logo.webp"
              alt=""
              width={48}
              height={48}
              priority
              className="h-9 w-9 shrink-0 object-contain sm:h-11 sm:w-11"
            />
            <div className="min-w-0">
              <span className="block truncate text-base font-bold text-foreground">{t("Chash Orbit")}</span>
              <p className="hidden truncate text-sm text-muted-foreground sm:block">
                {t("Crop advice for your field, from satellite data")}
              </p>
            </div>
          </div>
          <HeaderMenu
            analysis={analysis}
            onPrint={handlePrint}
            onStartOver={reset}
            canStartOver={Boolean(analysis || selected || activePolygon)}
          />
        </div>
      </header>

      {/* ── PRINT-ONLY REPORT HEADER ──────────────────────────────────── */}
      <div className="hidden print-only mb-6 border-b border-gray-300 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t("Chash Orbit crop plan")}</h1>
            <p className="text-sm text-gray-600">{t("Crop advice for your field, from satellite data")}</p>
          </div>
          <div className="text-right tabular-nums text-xs text-gray-600">
            <div>
              <strong>{t("Location")}:</strong> {analysis?.field.locationName || analysis?.field.name}
            </div>
            <div>
              <strong>{t("Coordinates")}:</strong>{" "}
              {analysis && formatLatLng(analysis.field.latitude, analysis.field.longitude)}
            </div>
            <div>
              <strong>{t("Area")}:</strong> {analysis?.field.area ? formatArea(analysis.field.area) : "—"}
            </div>
            <div>
              <strong>{t("Date")}:</strong> {new Date().toLocaleDateString(locale)}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-4 sm:px-6 sm:py-6">
        <StepIndicator current={currentStep} done={stepsDone} />

        {/* ── STEP 1: FIND YOUR FIELD ───────────────────────────────── */}
        <section
          id="step-field"
          tabIndex={-1}
          aria-labelledby="step-field-title"
          className="no-print relative z-30 scroll-mt-20 space-y-3 outline-none"
        >
          <h2 id="step-field-title" className="text-xl font-semibold text-foreground">
            {t("Step 1: Find your field")}
          </h2>

          <div className="relative z-40 flex flex-col gap-3 overflow-visible rounded-xl bg-card p-3 shadow-card">
            <div className="relative z-50 w-full max-w-2xl">
              <LocationSearch
                onSelect={(r) => {
                  setActivePolygon(null);
                  setSelected(r);
                }}
                onClear={() => {
                  setActivePolygon(null);
                  setSelected(null);
                }}
                dropdownPosition="bottom"
                className="w-full"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-sm font-medium text-muted-foreground">{t("Popular places:")}</span>
              {POPULAR_PLACES.map((place) => (
                <button
                  key={place.name}
                  type="button"
                  onClick={() => handlePlaceJump(place)}
                  aria-pressed={selected?.name === place.name}
                  className={cn(
                    "min-h-10 rounded-full px-4 text-sm font-medium transition-colors",
                    selected?.name === place.name
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--as-semantic-color-border-subtle)] hover:bg-subtle",
                  )}
                >
                  {t(place.label)}
                </button>
              ))}
            </div>
          </div>

          <div className="relative z-10 overflow-hidden rounded-xl bg-subtle shadow-card">
            <PolygonMap
              latitude={mapLat}
              longitude={mapLng}
              zoom={mapZoom}
              height="clamp(320px, 50vh, 600px)"
              enableDrawing={true}
              showToolbar={true}
              initialPolygon={activePolygon?.coordinates ?? undefined}
              onPolygonChange={handlePolygonChange}
              onLocationSelect={handleMapPick}
              globeTarget={
                activePolygon
                  ? { latitude: activePolygon.centroid[1], longitude: activePolygon.centroid[0], name: t("My field") }
                  : selected
                    ? { latitude: selected.latitude, longitude: selected.longitude, name: selected.name }
                    : null
              }
            />
            {(selected || activePolygon) && (
              <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-background/95 px-3 py-2 shadow-menu backdrop-blur-md">
                <MapPin className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                <span className="truncate text-sm font-semibold text-foreground">
                  {activePolygon ? t("My field") : selected?.name}
                </span>
                {activePolygon && <Badge variant="success">{formatArea(activePolygon.areaHa)}</Badge>}
              </div>
            )}
          </div>

          <FieldSetupCard
            selected={selected}
            activePolygon={activePolygon}
            onUsePlot={setActivePolygon}
            onChangeField={() => setActivePolygon(null)}
            onContinue={() => scrollToId("step-farm")}
          />
        </section>

        {/* ── STEPS 2 + 3 ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section
            id="step-farm"
            tabIndex={-1}
            aria-labelledby="step-farm-title"
            className="no-print scroll-mt-20 space-y-3 outline-none lg:col-span-5 xl:col-span-4"
          >
            <h2 id="step-farm-title" className="text-xl font-semibold text-foreground">
              {t("Step 2: About your farm")}
            </h2>
            <FarmerProfileForm
              onAnalyze={handleProfileFormAnalyze}
              isAnalyzing={isAnalyzing}
              blockedReason={formBlockedReason}
            />
          </section>

          <section
            id="step-plan"
            ref={resultsRef}
            tabIndex={-1}
            aria-labelledby="step-plan-title"
            className="scroll-mt-20 space-y-4 pb-16 outline-none lg:col-span-7 xl:col-span-8"
          >
            <div className="no-print flex flex-wrap items-center justify-between gap-3">
              <h2 id="step-plan-title" className="text-xl font-semibold text-foreground">
                {t("Step 3: Your plan")}
              </h2>
              {analysis && !isAnalyzing && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => void handleShare()}>
                    <Share2 className="size-4" aria-hidden="true" />
                    {t("Share")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handlePrint}>
                    <Printer className="size-4" aria-hidden="true" />
                    {t("Print")}
                  </Button>
                </div>
              )}
            </div>

            {analysisError && !isAnalyzing && (
              <div role="alert" className="flex flex-col gap-3 rounded-xl bg-critical-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 size-5 shrink-0 text-critical" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-foreground">{t("Something went wrong")}</p>
                    <p className="text-sm text-foreground/80">{analysisError}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={clearAnalysisError}>{t("Close")}</Button>
                  <Button onClick={() => void retryAnalysis()}>
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {t("Try again")}
                  </Button>
                </div>
              </div>
            )}

            {isAnalyzing && <AnalyzingCard />}

            {!analysis && !isAnalyzing && (
              <Card className="gap-4 px-6">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-surface text-success">
                    <Sprout className="size-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-foreground">{t("Your crop plan will appear here")}</p>
                    <p className="mt-1 text-base text-muted-foreground">
                      {t("We will tell you the best crop to plant next, when to sow it, and the main weather risk for your field.")}
                    </p>
                  </div>
                </div>
                <ul className="space-y-2 text-base">
                  {[
                    { done: hasField, label: t("Mark your field (step 1)") },
                    { done: false, label: t("Answer a few questions about your farm (step 2)") },
                    { done: false, label: t("Tap “Show my crop plan”") },
                  ].map((item) => (
                    <li key={item.label} className="flex items-center gap-2.5">
                      <span className={cn("flex size-6 items-center justify-center rounded-full", item.done ? "bg-success text-background" : "bg-subtle")}>
                        {item.done && <Check className="size-3.5" aria-hidden="true" />}
                      </span>
                      <span className={item.done ? "text-muted-foreground line-through" : "text-foreground"}>{item.label}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {analysis && !isAnalyzing && (
              <>
                <PlanSummary analysis={analysis} onShowFarmingSteps={() => openDetailsTab("workspace")} />

                {/* Ask the advisor */}
                <Card className="no-print gap-3 px-6">
                  <p className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <MessageCircle className="size-5" aria-hidden="true" />
                    {t("Have a question? Ask the farming advisor")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      t("Why is this crop best for my field?"),
                      t("How much water does it need?"),
                      t("Which fertilizer should I use, and when?"),
                    ].map((q) => (
                      <Button key={q} variant="outline" size="sm" className="!h-auto min-h-10 whitespace-normal py-2 text-left" onClick={() => askAdvisor(q)}>
                        {q}
                      </Button>
                    ))}
                  </div>
                </Card>

                {/* Details toggle */}
                <div className="no-print flex flex-col gap-3 rounded-xl bg-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-foreground">{t("Want more detail?")}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("See the satellite weather data, all crop scores, and step-by-step farming guides.")}
                    </p>
                  </div>
                  <Button
                    variant={showDetails ? "secondary" : "outline"}
                    onClick={() => setShowDetails(!showDetails)}
                    aria-expanded={showDetails}
                    aria-controls="plan-details"
                  >
                    <SlidersHorizontal className="size-4" aria-hidden="true" />
                    {showDetails ? t("Hide details") : t("Show details")}
                  </Button>
                </div>

                {showDetails && (
                  <div id="plan-details" tabIndex={-1} className="scroll-mt-20 space-y-4 outline-none">
                    <div
                      role="tablist"
                      aria-label={t("Plan details")}
                      className="no-print flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-subtle p-1"
                    >
                      {RESULT_TABS.map(({ id, label, icon: Icon }) => {
                        const active = activeResultTab === id;
                        return (
                          <button
                            key={id}
                            id={`analysis-tab-${id}`}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            aria-controls="analysis-panel"
                            tabIndex={active ? 0 : -1}
                            onClick={() => setDashboardTab(id)}
                            onKeyDown={(event) => {
                              const currentIndex = RESULT_TABS.findIndex((tab) => tab.id === id);
                              let nextIndex = currentIndex;
                              if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % RESULT_TABS.length;
                              else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + RESULT_TABS.length) % RESULT_TABS.length;
                              else if (event.key === "Home") nextIndex = 0;
                              else if (event.key === "End") nextIndex = RESULT_TABS.length - 1;
                              else return;
                              event.preventDefault();
                              const nextTab = RESULT_TABS[nextIndex];
                              setDashboardTab(nextTab.id);
                              document.getElementById(`analysis-tab-${nextTab.id}`)?.focus();
                            }}
                            className={cn(
                              "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                              active
                                ? "bg-background text-foreground shadow-[var(--as-elevation-shadow-drop-1)]"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <Icon className="size-4" />
                            {t(label)}
                          </button>
                        );
                      })}
                    </div>

                    <div id="analysis-panel" role="tabpanel" aria-labelledby={`analysis-tab-${activeResultTab}`} className="space-y-6">
                      {activeResultTab === "signals" && <SignalsPanel analysis={analysis} />}
                      {analysis.viability?.farmable === false && activeResultTab !== "signals" && (
                        <section id="data-sources">
                          <LearnPanel analysis={analysis} />
                        </section>
                      )}
                      {analysis.viability?.farmable !== false && activeResultTab === "workspace" && <CropWorkspace analysis={analysis} />}
                      {analysis.viability?.farmable !== false && activeResultTab === "compare" && <ComparePanel analysis={analysis} />}
                      {analysis.viability?.farmable !== false && activeResultTab === "field" && (
                        <div className="space-y-6">
                          <section id="verdict">
                            <VerdictCard analysis={analysis} />
                          </section>
                          <section id="ranked-crops">
                            <RankedCropsSection analysis={analysis} />
                          </section>
                          <section id="rotation-timeline">
                            <RotationTimelineSection analysis={analysis} />
                          </section>
                          <section id="scenario-sliders">
                            <ScenarioPanel analysis={analysis} />
                          </section>
                          <section id="data-sources">
                            <LearnPanel analysis={analysis} />
                          </section>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <footer className="no-print mt-auto border-t border-border px-4 pb-24 pt-5 text-center text-sm text-muted-foreground sm:px-24 sm:pb-5 md:px-72">
        {t("Chash Orbit uses NASA satellite data (POWER, MODIS, Sentinel-2). Always check advice with your local agriculture officer.")}
      </footer>

      <FloatingAdvisorChat analysis={analysis} />
    </div>
  );
}
