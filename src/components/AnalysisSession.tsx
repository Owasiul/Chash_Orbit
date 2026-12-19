"use client";

import React, { useState, useRef } from "react";
import {
  Camera,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Send,
  Loader2,
  ShieldCheck,
  RotateCcw,
  FlaskConical,
  Sprout,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/locale";

export interface DiagnosisData {
  cropName: string;
  isHealthy: boolean;
  diseaseIdentified: string;
  confidencePercentage: number;
  severityLevel: "LOW" | "MODERATE" | "CRITICAL" | "NONE";
  symptoms: string[];
  organicRemedy: string;
  chemicalTreatment?: string;
  preventativeTips: string[];
}

interface ChatMessage {
  sender: "user" | "ai";
  text: string;
}

export default function AnalysisSession() {
  const { t, locale, number } = useTranslation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Session states
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [cropHint, setCropHint] = useState("");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [diagnosis, setDiagnosis] = useState<DiagnosisData | null>(null);

  // Chat states
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle image selection/capture
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Mirrors the server limit in src/app/api/analyze/route.ts.
      if (file.size > 8 * 1024 * 1024) {
        setErrorMessage(t("This photo is larger than 8 MB. Please choose a smaller photo."));
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Run the AI Diagnosis
  const handleStartAnalysis = async () => {
    if (!imagePreview) return;

    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage(t("Sending your photo…"));

    try {
      setTimeout(
        () => setStatusMessage(t("Looking for signs of disease…")),
        1200,
      );
      setTimeout(
        () => setStatusMessage(t("Writing treatment advice…")),
        2400,
      );

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: imagePreview,
          cropHint,
          notes,
          locale,
        }),
      });

      const res = await response.json();

      if (!response.ok) {
        throw new Error(response.status === 429 ? "busy" : "server");
      }

      setDiagnosis(res.data);
      // Initialize chat with a welcome message
      setMessages([
        {
          sender: "ai",
          text: t("Diagnosis done for your {crop}. Ask me about doses, organic options or prevention.", { crop: res.data.cropName }),
        },
      ]);
    } catch (err: any) {
      setErrorMessage(
        err?.message === "busy"
          ? t("Too many requests right now. Please wait a minute and try again.")
          : err?.message === "server"
            ? t("We could not check this photo. Try a clearer photo taken in daylight, or try again.")
            : t("No internet connection, or the service did not answer. Check your connection and try again."),
      );
    } finally {
      setIsLoading(false);
      setStatusMessage("");
    }
  };

  // Handle follow-up conversational questions
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || isChatLoading) return;

    const userText = inputMessage;
    setInputMessage("");
    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setIsChatLoading(true);

    try {
      const res = await fetch("/api/analyze/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          diagnosisContext: diagnosis,
          locale,
        }),
      });

      const data = await res.json();
      setMessages((prev) => [...prev, { sender: "ai", text: data.reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: "ai",
          text: t("Sorry, I could not answer right now. Please try again."),
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Reset Session
  const handleReset = () => {
    setImagePreview(null);
    setCropHint("");
    setNotes("");
    setDiagnosis(null);
    setMessages([]);
  };

  const severityVariant = diagnosis?.isHealthy
    ? "success"
    : diagnosis?.severityLevel === "CRITICAL"
      ? "destructive"
      : "warning";
  const inset =
    "shadow-[inset_0_0_0_1px_var(--as-semantic-color-border-subtle)]";

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-4 sm:p-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold text-foreground">
          {t("Crop health check")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("Upload or take a photo of your crop for an AI diagnosis and treatment advice.")}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl bg-critical-surface p-4"
        >
          <p className="text-base text-foreground">{errorMessage}</p>
          <Button variant="ghost" size="sm" onClick={() => setErrorMessage(null)}>
            {t("Close")}
          </Button>
        </div>
      )}

      {/* 1. Upload stage */}
      {!diagnosis && (
        <Card className="gap-6 px-6">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "w-full cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors",
              imagePreview
                ? "border-success/50 bg-success-surface"
                : "border-border-strong bg-subtle hover:border-foreground",
            )}
          >
            {imagePreview ? (
              <span className="flex flex-col items-center">
                <img
                  src={imagePreview}
                  alt={t("Selected crop photo")}
                  className="mb-4 max-h-64 rounded-lg object-contain"
                />
                <span className="text-sm font-medium text-foreground">
                  {t("Choose a different photo")}
                </span>
              </span>
            ) : (
              <span className="flex flex-col items-center justify-center gap-3">
                <span className="rounded-full bg-background p-4 text-foreground shadow-card">
                  <Camera className="size-7" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-foreground">
                    {t("Upload or take a photo")}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {t("JPG, PNG, WEBP or HEIC, up to 8 MB")}
                  </span>
                </span>
              </span>
            )}
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageChange}
            accept="image/*"
            capture="environment" // Opens the camera directly on mobile devices
            className="hidden"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="crop-hint"
                className="block text-sm font-semibold text-foreground"
              >
                {t("Crop name")}{" "}
                <span className="font-normal text-muted-foreground">
                  {t("(optional)")}
                </span>
              </label>
              <Input
                id="crop-hint"
                placeholder={t("e.g. Rice, Tomato, Potato")}
                value={cropHint}
                onChange={(e) => setCropHint(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="crop-notes"
                className="block text-sm font-semibold text-foreground"
              >
                {t("What you noticed")}{" "}
                <span className="font-normal text-muted-foreground">
                  {t("(optional)")}
                </span>
              </label>
              <Input
                id="crop-notes"
                placeholder={t("e.g. Yellow spots on lower leaves")}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <Button
            size="lg"
            onClick={handleStartAnalysis}
            disabled={!imagePreview || isLoading}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                <span>{statusMessage}</span>
              </>
            ) : (
              <>
                <Sprout className="size-5" aria-hidden="true" />
                <span>{t("Check crop health")}</span>
              </>
            )}
          </Button>
        </Card>
      )}

      {/* 2. Diagnosis */}
      {diagnosis && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-foreground">{t("Diagnosis")}</h2>
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t("New photo")}
            </Button>
          </div>

          <Card className="px-6">
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-3">
              <img
                src={imagePreview!}
                alt={t("Analyzed crop")}
                className="h-48 w-full rounded-lg object-cover"
              />
              <div className="space-y-3 md:col-span-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold text-foreground">
                    {diagnosis.cropName}
                  </span>
                  <Badge variant={severityVariant}>
                    {diagnosis.isHealthy ? (
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    ) : diagnosis.severityLevel === "CRITICAL" ? (
                      <XCircle className="size-3.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="size-3.5" aria-hidden="true" />
                    )}
                    {diagnosis.isHealthy
                      ? t("Healthy")
                      : diagnosis.severityLevel === "CRITICAL"
                        ? t("Serious problem")
                        : diagnosis.severityLevel === "MODERATE"
                          ? t("Medium problem")
                          : t("Small problem")}
                  </Badge>
                </div>
                <p className="text-2xl font-semibold text-foreground">
                  {diagnosis.isHealthy
                    ? t("No disease detected")
                    : diagnosis.diseaseIdentified}
                </p>
                <div>
                  <div className="mb-1.5 flex justify-between text-xs font-medium text-muted-foreground">
                    <span>{t("Confidence")}</span>
                    <span className="tabular-nums text-foreground">
                      {number(diagnosis.confidencePercentage)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-2 rounded-full bg-foreground transition-all duration-500"
                      style={{ width: `${diagnosis.confidencePercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {diagnosis.symptoms?.length > 0 && (
            <Card className="gap-3 px-6">
              <h3 className="flex items-center gap-2 font-semibold text-foreground">
                <AlertTriangle
                  className="size-4 text-warning"
                  aria-hidden="true"
                />
                {t("Symptoms observed")}
              </h3>
              <ul className="grid list-disc grid-cols-1 gap-x-6 gap-y-2 pl-5 text-sm text-muted-foreground marker:text-foreground sm:grid-cols-2">
                {diagnosis.symptoms.map((symptom, idx) => (
                  <li key={idx}>{symptom}</li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl bg-success-surface p-5">
              <h4 className="flex items-center gap-2 font-semibold text-success">
                <ShieldCheck className="size-5" aria-hidden="true" />
                {t("Organic remedy")}
              </h4>
              <p className="text-sm leading-relaxed text-foreground">
                {diagnosis.organicRemedy || t("No action required.")}
              </p>
            </div>
            <div className="space-y-2 rounded-xl bg-info-surface p-5">
              <h4 className="flex items-center gap-2 font-semibold text-info">
                <FlaskConical className="size-5" aria-hidden="true" />
                {t("Chemical treatment")}
              </h4>
              <p className="text-sm leading-relaxed text-foreground">
                {diagnosis.chemicalTreatment ||
                  t("Not recommended unless the condition gets worse.")}
              </p>
            </div>
          </div>

          {/* 3. Follow-up chat */}
          <Card className="h-96 gap-0 overflow-hidden py-0">
            <div className="border-b border-border px-5 py-3">
              <h4 className="text-sm font-semibold text-foreground">
                {t("Ask about this diagnosis")}
              </h4>
              <p className="text-xs text-muted-foreground">
                {t("Dosage, timing, organic alternatives, prevention")}
              </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "flex",
                    m.sender === "user" ? "justify-end" : "justify-start",
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-xl px-4 py-2 text-sm leading-relaxed",
                      m.sender === "user"
                        ? "rounded-br-sm bg-primary text-primary-foreground"
                        : cn(
                            "rounded-bl-sm bg-background text-foreground",
                            inset,
                          ),
                    )}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {isChatLoading && (
                <div className="flex justify-start">
                  <div
                    className={cn(
                      "flex items-center gap-1.5 rounded-xl bg-background px-4 py-2 text-xs text-muted-foreground",
                      inset,
                    )}
                  >
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />{" "}
                    {t("Thinking…")}
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="flex gap-2 border-t border-border p-3"
            >
              <Input
                placeholder={t("Ask about fertilizer doses, spraying time…")}
                aria-label={t("Your question")}
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                className="flex-1 rounded-full"
              />
              <Button
                type="submit"
                size="icon"
                aria-label={t("Send")}
                disabled={!inputMessage.trim() || isChatLoading}
              >
                <Send className="size-4" aria-hidden="true" />
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
