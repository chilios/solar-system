import { useEffect } from "react";
import { ObservatoryChrome } from "./Hud";
import { SolarScene } from "./SolarScene";
import { bindPrefs, loadPrefs, simYears, useSim } from "./store";

declare global {
  interface Window {
    __helioscope?: {
      focus: string | null;
      paused: boolean;
      speed: number;
      years: number;
    };
  }
}

export function SolarApp() {
  useEffect(() => {
    const saved = loadPrefs();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (saved) useSim.setState(saved);
    else if (reduce) useSim.setState({ speed: 0.35 });

    const unbind = bindPrefs();
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (e.code === "Space" && tag === "BUTTON") return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        useSim.getState().togglePaused();
      } else if (e.code === "Escape") {
        useSim.getState().setFocus(null);
      }
    };
    window.addEventListener("keydown", onKey);
    window.__helioscope = {
      get focus() {
        return useSim.getState().focus;
      },
      get paused() {
        return useSim.getState().paused;
      },
      get speed() {
        return useSim.getState().speed;
      },
      get years() {
        return simYears.value;
      },
    } as Window["__helioscope"];

    return () => {
      unbind();
      window.removeEventListener("keydown", onKey);
      delete window.__helioscope;
    };
  }, []);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg text-fg">
      <p className="sr-only">
        Interactive model of the Sun and eight planets. Pause time, change the speed, and choose a world to
        move the camera.
      </p>
      <div className="absolute inset-0">
        <SolarScene />
      </div>
      <div className="vignette pointer-events-none absolute inset-0" aria-hidden />
      <ObservatoryChrome />
    </main>
  );
}
