import { useAppStore } from "../../state/store";
import type { ExperimentId } from "../../state/store";

const NAMES: Record<ExperimentId, string> = {
  gravity: "Gravity",
  pendulum: "Double Pendulum",
  emergence: "Emergence",
  freelab: "Free Lab",
};

export function TopBar() {
  const { experiment, setExperiment, paused, togglePaused, speed, setSpeed, goToLanding, diagnostics, showDiagnostics, toggleDiagnostics, showGrid, toggleGrid, fieldMode, toggleFieldMode } =
    useAppStore();

  return (
    <div className="topbar">
      <div className="topbar-left">
        <button className="brand" onClick={goToLanding} title="Back to landing">
          FIELD
        </button>
        <div className="divider" />
        <select className="experiment-select" value={experiment} onChange={(e) => setExperiment(e.target.value as ExperimentId)}>
          {Object.entries(NAMES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="topbar-center">
        <button className="icon-btn" onClick={togglePaused} title="Space">
          {paused ? "▶ Run" : "⏸ Pause"}
        </button>
        <label className="speed-control">
          Speed
          <input type="range" min={0.1} max={3} step={0.1} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
          <span>{speed.toFixed(1)}×</span>
        </label>
        <button className={`icon-btn ${fieldMode ? "active" : ""}`} onClick={toggleFieldMode} title="F">
          Field mode
        </button>
        <button className={`icon-btn ${showGrid ? "active" : ""}`} onClick={toggleGrid} title="Toggle spatial grid overlay">
          Grid
        </button>
        <button className={`icon-btn ${showDiagnostics ? "active" : ""}`} onClick={toggleDiagnostics}>
          Diagnostics
        </button>
      </div>

      <div className="topbar-right">
        <span className="fps">{diagnostics.fps.toFixed(0)} fps</span>
        <span className="body-count">{diagnostics.bodyCount} bodies</span>
      </div>
    </div>
  );
}
