type Variant = "A" | "B";
type Counts = { viewed: number; clicked: number; saved: number };
const empty = (): Counts => ({ viewed: 0, clicked: 0, saved: 0 });
const pending = new Map<string, Counts>();
let sender:
  | ((data: Counts & { band: string; variant?: Variant }) => Promise<void>)
  | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const candidates = new Map<
  string,
  { at: number; band: string; variant?: Variant }
>();
function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (!sender) return;
  for (const [key, data] of pending) {
    const [band, group] = key.split("/");
    const variant = group === "A" || group === "B" ? group : undefined;
    void sender({ ...data, band, variant }).catch(() => {
      /* Avoid replaying ambiguous writes. */
    });
  }
  pending.clear();
}
export function connectMetrics(
  send: (data: Counts & { band: string; variant?: Variant }) => Promise<void>,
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
export function count(kind: keyof Counts, band: string, variant?: Variant) {
  if (!sender) return;
  const key = band + "/" + (variant ?? "");
  const row = pending.get(key) ?? empty();
  row[kind]++;
  pending.set(key, row);
  if (row[kind] >= 100) flush();
  else timer ??= setTimeout(flush, 1500);
}
export function attribute(
  id: string,
  click: boolean,
  band: string,
  variant?: Variant,
) {
  if (!sender) return;
  if (click) count("clicked", band, variant);
  candidates.set(id, { at: Date.now(), band, variant });
  if (candidates.size > 100) candidates.delete(candidates.keys().next().value!);
}
export function confirmedSaves(before: string[], after: string[]) {
  for (const id of after) {
    if (before.includes(id)) continue;
    const at = candidates.get(id);
    if (at !== undefined && Date.now() - at.at < 1800000)
      count("saved", at.band, at.variant);
    candidates.delete(id);
  }
}
