import { create } from "zustand";

export type ExperimentId = "gravity" | "pendulum" | "emergence" | "freelab";
export type Screen = "landing" | "lab";

export interface DiagnosticsSnapshot {
  bodyCount: number;
  constraintCount: number;
  fieldCount: number;
  pairChecks: number;
  neighborQueries: number;
  stepTimeMs: number;
  fps: number;
  frameTimeMs: number;
  broadphase: boolean;
}

interface AppState {
  screen: Screen;
  experiment: ExperimentId;
  paused: boolean;
  speed: number;
  showDiagnostics: boolean;
  showGrid: boolean;
  fieldMode: boolean;
  diagnostics: DiagnosticsSnapshot;

  goToLab: (experiment: ExperimentId) => void;
  goToLanding: () => void;
  setExperiment: (experiment: ExperimentId) => void;
  togglePaused: () => void;
  setSpeed: (speed: number) => void;
  toggleDiagnostics: () => void;
  toggleGrid: () => void;
  toggleFieldMode: () => void;
  setDiagnostics: (d: DiagnosticsSnapshot) => void;
}

export const useAppStore = create<AppState>((set) => ({
  screen: "landing",
  experiment: "gravity",
  paused: false,
  speed: 1,
  showDiagnostics: true,
  showGrid: false,
  fieldMode: false,
  diagnostics: {
    bodyCount: 0,
    constraintCount: 0,
    fieldCount: 0,
    pairChecks: 0,
    neighborQueries: 0,
    stepTimeMs: 0,
    fps: 0,
    frameTimeMs: 0,
    broadphase: true,
  },

  goToLab: (experiment) => set({ screen: "lab", experiment }),
  goToLanding: () => set({ screen: "landing" }),
  setExperiment: (experiment) => set({ experiment }),
  togglePaused: () => set((s) => ({ paused: !s.paused })),
  setSpeed: (speed) => set({ speed }),
  toggleDiagnostics: () => set((s) => ({ showDiagnostics: !s.showDiagnostics })),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleFieldMode: () => set((s) => ({ fieldMode: !s.fieldMode })),
  setDiagnostics: (d) => set({ diagnostics: d }),
}));
