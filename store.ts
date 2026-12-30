import { create } from "zustand";

export type SimState = {
  paused: boolean;
  speed: number;
  labels: boolean;
  trails: boolean;
  focus: string | null;
  hover: string | null;
  years: number;
  togglePaused: () => void;
  setSpeed: (speed: number) => void;
  setLabels: (labels: boolean) => void;
  setTrails: (trails: boolean) => void;
  setFocus: (focus: string | null) => void;
  setHover: (hover: string | null) => void;
  setYears: (years: number) => void;
};

export const useSim = create<SimState>((set) => ({
  paused: false,
  speed: 1,
  labels: true,
  trails: true,
  focus: null,
  hover: null,
  years: 0,
  togglePaused: () => set((s) => ({ paused: !s.paused })),
  setSpeed: (speed) => set({ speed }),
  setLabels: (labels) => set({ labels }),
  setTrails: (trails) => set({ trails }),
  setFocus: (focus) => set({ focus }),
  setHover: (hover) => set({ hover }),
  setYears: (years) => set({ years }),
}));

/** Screen-space name tags. The scene writes transforms; React only owns the nodes. */
export const labelEls = new Map<string, HTMLDivElement>();

const PREFS_KEY = "helioscope-prefs";

export function loadPrefs(): { speed: number; labels: boolean; trails: boolean } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<{ speed: number; labels: boolean; trails: boolean }>;
    if (typeof data.speed !== "number" || !Number.isFinite(data.speed)) return null;
    return {
      speed: Math.min(30, Math.max(0.25, data.speed)),
      labels: data.labels !== false,
      trails: data.trails !== false,
    };
  } catch {
    return null;
  }
}

export function bindPrefs() {
  return useSim.subscribe((s) => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ speed: s.speed, labels: s.labels, trails: s.trails }),
      );
    } catch {
      /* private mode / quota */
    }
  });
}
