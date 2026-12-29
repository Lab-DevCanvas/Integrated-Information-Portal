type Counts = { viewed: number; clicked: number; saved: number };
const empty = (): Counts => ({ viewed: 0, clicked: 0, saved: 0 });
const pending = new Map<string, Counts>();
let sender: ((data: Counts & { band: string }) => Promise<void>) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const candidates = new Map<string, { at: number; band: string }>();
function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (!sender) return;
  for (const [band, data] of pending) {
    void sender({ ...data, band }).catch(() => {
      /* Avoid replaying ambiguous writes. */
    });
  }
  pending.clear();
}
export function connectMetrics(
  send: (data: Counts & { band: string }) => Promise<void>,
  signal: AbortSignal,
) {
  sender = send;
  window.addEventListener("pagehide", flush);
  signal.addEventListener(
    "abort",
    () => {
      window.removeEventListener("pagehide", flush);
      clearTimeout(timer);
      timer = undefined;
      sender = undefined;
      candidates.clear();
      pending.clear();
    },
    { once: true },
  );
}
export function count(kind: keyof Counts, band: string) {
  if (!sender) return;
  const row = pending.get(band) ?? empty();
  row[kind]++;
  pending.set(band, row);
  if (row[kind] >= 100) flush();
  else timer ??= setTimeout(flush, 1500);
}
export function attribute(id: string, click: boolean, band: string) {
  if (!sender) return;
  if (click) count("clicked", band);
  candidates.set(id, { at: Date.now(), band });
  if (candidates.size > 100) candidates.delete(candidates.keys().next().value!);
}
export function confirmedSaves(before: string[], after: string[]) {
  for (const id of after) {
    if (before.includes(id)) continue;
    const at = candidates.get(id);
    if (at !== undefined && Date.now() - at.at < 1800000)
      count("saved", at.band);
    candidates.delete(id);
  }
}
