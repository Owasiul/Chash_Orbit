// Chash Orbit — application flow state (single-page state machine).
// The whole app lives on `/` (per the constraint that users only see the
// `/` route). This store tracks the current view + farmer inputs + analysis
// result.

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Environment } from '@/lib/nasa/environment';
import type { VegetationAnalysis } from '@/lib/nasa/modis';
import { revivePowerSeries } from '@/lib/nasa/revive-power';
import type {
  AnalysisResult,
  FarmerInputs,
  FarmerPriorities,
} from '@/lib/decision/engine';
import type { GeoResult } from '@/lib/location';
import { translateMessage, type Locale } from '@/lib/i18n';

export type View =
  | 'home'
  | 'onboarding'
  | 'analyzing'
  | 'dashboard';

export type DashboardTab =
  | 'field'
  | 'signals'
  | 'workspace'
  | 'crops'
  | 'planner'
  | 'compare'
  | 'scenario'
  | 'learn'
  | 'advisor';

export interface FieldSummary {
  farmId: string;
  name: string;
  locationName: string;
  country: string | null;
  latitude: number;
  longitude: number;
  area: number | null;
  areaUnit: string | null;
  soilType: string;
  irrigationType: string | null;
  currentCrop: string | null;
  desiredCrops: string[];
  priorities: FarmerPriorities;
  createdAt: string;
  updatedAt: string;
}

export interface FullAnalysis {
  field: FieldSummary;
  environment: Environment;
  viability?: AnalysisResult['viability'];
  risks: AnalysisResult['risks'];
  cropCompatibility: AnalysisResult['cropCompatibility'];
  recommendations: AnalysisResult['recommendations'];
  rotationPlan: AnalysisResult['rotationPlan'];
  sources: { name: string; source: 'live' | 'cached' | 'demo' | 'derived'; attribution: string; resolution?: string }[];
}

function reviveAnalysis(analysis: FullAnalysis): FullAnalysis {
  const power = analysis.environment.rawPower;
  if (!power) return analysis;
  return { ...analysis, environment: { ...analysis.environment, rawPower: revivePowerSeries(power) } };
}

export interface PolygonData {
  coordinates: [number, number][];
  areaHa: number;
  areaAcres: number;
  centroid: [number, number];
  bbox: [number, number, number, number];
  geojson?: any;
}

interface AppState {
  view: View;
  dashboardTab: DashboardTab;

  // Selected location (from globe search)
  selected: GeoResult | null;

  // Active drawn polygon boundary and metrics
  activePolygon: PolygonData | null;

  // Farmer inputs collected during onboarding
  inputs: FarmerInputs | null;

  // Final analysis result
  analysis: FullAnalysis | null;
  advisorChatHistory: any[];
  advisorReport: any | null;

  /** Plain-language message from the last failed analysis (null when fine). */
  analysisError: string | null;
  /** Inputs of the last analysis request, kept so "Try again" can resend it. */
  lastRequest: { inputs: FarmerInputs; meta: AnalysisMeta } | null;

  // Actions
  setView: (v: View) => void;
  setDashboardTab: (t: DashboardTab) => void;
  setSelected: (g: GeoResult | null) => void;
  setActivePolygon: (p: PolygonData | null) => void;
  setInputs: (i: FarmerInputs) => void;
  setAnalysis: (a: FullAnalysis | null) => void;
  updateVegetation: (veg: VegetationAnalysis) => void;
  setAdvisorChatHistory: (history: any[]) => void;
  setAdvisorReport: (report: any | null) => void;
  // Saves the inputs, shows the analyzing screen, and calls the analyze API.
  runAnalysis: (inputs: FarmerInputs, meta: AnalysisMeta) => Promise<void>;
  retryAnalysis: () => Promise<void>;
  clearAnalysisError: () => void;
  reset: () => void;
}

export interface AnalysisMeta {
  locationName: string;
  country?: string;
  locale?: Locale;
}

// localStorage that never throws: a full quota or private mode just means the
// plan is not kept after a reload. Writes are held back until the saved plan
// has been restored; otherwise an early update on mount (e.g. the map
// reporting "no polygon") would overwrite the saved plan with empty state.
let planRestored = false;
const safeLocalStorage = {
  getItem: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string) => {
    if (!planRestored) return;
    try {
      localStorage.setItem(key, value);
    } catch {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
  },
  removeItem: (key: string) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
  view: 'home',
  dashboardTab: 'field',
  selected: null,
  activePolygon: null,
  inputs: null,
  analysis: null,
  advisorChatHistory: [],
  advisorReport: null,
  analysisError: null,
  lastRequest: null,
  setView: (v) => set({ view: v }),
  setDashboardTab: (t) => set({ dashboardTab: t }),
  setSelected: (g) => set({ selected: g }),
  setActivePolygon: (p) => set({ activePolygon: p }),
  setInputs: (i) => set({ inputs: i }),
  setAnalysis: (a) => set({ analysis: a ? reviveAnalysis(a) : null }),
  updateVegetation: (veg) =>
    set((state) => {
      if (!state.analysis) return state;
      // Observed NDVI below 0.05 means open water, ice or snow, not crops.
      const observed = veg.source === 'live' || veg.source === 'cached';
      const barren = observed && typeof veg.ndvi === 'number' && veg.ndvi < 0.05;
      const viability =
        barren && state.analysis.viability?.farmable !== false
          ? {
              farmable: false,
              reason: `Satellite vegetation data (MODIS NDVI ${veg.ndvi.toFixed(2)}) shows water, ice or bare ground here, so no crops are recommended.`,
            }
          : state.analysis.viability;
      return {
        analysis: {
          ...state.analysis,
          viability,
          recommendations: barren ? [] : state.analysis.recommendations,
          environment: {
            ...state.analysis.environment,
            vegetation: veg,
          },
        },
      };
    }),
  setAdvisorChatHistory: (h) => set({ advisorChatHistory: h }),
  setAdvisorReport: (r) => set({ advisorReport: r }),
  runAnalysis: async (inputs, meta) => {
    set({
      inputs,
      lastRequest: { inputs, meta },
      analysisError: null,
      view: 'analyzing',
      advisorReport: null,
      advisorChatHistory: [],
    });
    try {
      const res = await fetch('/api/field/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...inputs, ...meta }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.error) {
        throw new Error(res.status === 429 ? 'busy' : 'server');
      }
      set({ analysis: reviveAnalysis(json as FullAnalysis), view: 'dashboard' });
    } catch (e) {
      // Shown to the farmer as a friendly message with "Try again".
      console.warn('Analysis failed:', e);
      const reason = (e as Error).message;
      const message =
        reason === 'busy'
          ? 'Too many requests right now. Please wait a minute and try again.'
          : reason === 'server'
            ? 'We could not get the weather and soil data for your field. Please try again.'
            : 'No internet connection, or the service did not answer. Check your connection and try again.';
      set({
        view: get().analysis ? 'dashboard' : 'home',
        analysisError: translateMessage(meta.locale ?? 'en', message),
      });
    }
  },
  retryAnalysis: async () => {
    const last = get().lastRequest;
    if (last) await get().runAnalysis(last.inputs, last.meta);
  },
  clearAnalysisError: () => set({ analysisError: null }),
  reset: () =>
    set({
      view: 'home',
      dashboardTab: 'field',
      selected: null,
      activePolygon: null,
      inputs: null,
      analysis: null,
      advisorChatHistory: [],
      advisorReport: null,
      analysisError: null,
      lastRequest: null,
    }),
    }),
    {
      // Keep the farmer's last field and plan across page reloads.
      name: 'chash-orbit-plan',
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      // Rehydrated manually after mount (see SinglePageDashboard) so the
      // server render and the first client render match.
      skipHydration: true,
      onRehydrateStorage: () => () => {
        planRestored = true;
      },
      partialize: (state) => ({
        selected: state.selected,
        activePolygon: state.activePolygon,
        inputs: state.inputs,
        analysis: state.analysis,
        lastRequest: state.lastRequest,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AppState>;
        return {
          ...current,
          ...saved,
          analysis: saved.analysis ? reviveAnalysis(saved.analysis) : null,
          view: saved.analysis ? 'dashboard' : current.view,
        };
      },
    },
  ),
);
