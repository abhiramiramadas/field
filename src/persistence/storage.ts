export interface SavedExperiment {
  name: string;
  experiment: string;
  config: unknown;
  savedAt: string;
}

const STORAGE_KEY = "field.savedExperiments.v1";

function readAll(): SavedExperiment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedExperiment[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: SavedExperiment[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function saveExperiment(entry: Omit<SavedExperiment, "savedAt">): void {
  const all = readAll().filter((e) => e.name !== entry.name);
  all.push({ ...entry, savedAt: new Date().toISOString() });
  writeAll(all);
}

export function listSavedExperiments(): SavedExperiment[] {
  return readAll();
}

export function deleteSavedExperiment(name: string): void {
  writeAll(readAll().filter((e) => e.name !== name));
}

export function exportExperimentAsJSON(entry: Omit<SavedExperiment, "savedAt">): string {
  return JSON.stringify({ ...entry, savedAt: new Date().toISOString() }, null, 2);
}

export function downloadJSON(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedExperiment(json: string): SavedExperiment | null {
  try {
    const parsed = JSON.parse(json);
    if (typeof parsed.experiment === "string" && "config" in parsed) {
      return parsed as SavedExperiment;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Serializes a config into a compact URL-safe base64 fragment for the
 * "Share Experiment" link. Deliberately just the config object (initial
 * conditions + parameters), not per-frame data — replay is achieved by
 * re-running the deterministic simulation from this seed, not by
 * storing captured frames.
 */
export function encodeExperimentToURL(config: unknown): string {
  const json = JSON.stringify(config);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64;
}

export function decodeExperimentFromURL(encoded: string): unknown | null {
  try {
    const json = decodeURIComponent(escape(atob(encoded)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}
