import { useAppStore } from "../../state/store";

export function DiagnosticsPanel() {
  const d = useAppStore((s) => s.diagnostics);
  const showDiagnostics = useAppStore((s) => s.showDiagnostics);
  if (!showDiagnostics) return null;

  return (
    <div className="diagnostics">
      <div className="diagnostics-title">Diagnostics</div>
      <Row label="Bodies" value={d.bodyCount} />
      <Row label="Constraints" value={d.constraintCount} />
      <Row label="Fields" value={d.fieldCount} />
      <Row label="Neighbor queries / step" value={d.neighborQueries} />
      <Row label="Pair checks / step" value={d.pairChecks} />
      <Row label="Step time" value={`${d.stepTimeMs.toFixed(2)} ms`} />
      <Row label="Frame time" value={`${d.frameTimeMs.toFixed(2)} ms`} />
      <Row label="Broadphase" value={d.broadphase ? "spatial hash" : "naive O(n²)"} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="diagnostics-row">
      <span className="diagnostics-label">{label}</span>
      <span className="diagnostics-value">{value}</span>
    </div>
  );
}
