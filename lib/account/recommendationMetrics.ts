type Counts = {viewed:number; clicked:number; saved:number};
const empty = ():Counts => ({viewed:0,clicked:0,saved:0});
let pending = empty();
let sender: ((data:Counts)=>Promise<void>) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const candidates = new Map<string,number>();
function flush() {
  clearTimeout(timer);
  timer = undefined;
  if (!sender || !Object.values(pending).some(Boolean)) return;
  const batch = pending;
  pending = empty();
  void sender(batch).catch(() => { /* Avoid double counting an ambiguous write. */ });
}
export function connectMetrics(send:(data:Counts)=>Promise<void>,signal:AbortSignal) {
  sender = send;
  window.addEventListener("pagehide",flush);
  signal.addEventListener("abort",() => {
    window.removeEventListener("pagehide",flush);
    clearTimeout(timer);
    timer = undefined;
    sender = undefined;
    candidates.clear();
    pending = empty();
  },{once:true});
}
export function count(kind:keyof Counts) {
  if (!sender) return;
  pending[kind]++;
  if (pending[kind]>=100) flush();
  else timer ??= setTimeout(flush,1500);
}
export function attribute(id:string, click:boolean) {
  if (!sender) return;
  if (click) count("clicked");
  candidates.set(id,Date.now());
  if (candidates.size>100) candidates.delete(candidates.keys().next().value!);
}
export function confirmedSaves(before:string[],after:string[]) {
  for (const id of after) {
    if (before.includes(id)) continue;
    const at = candidates.get(id);
    if (at !== undefined && Date.now()-at<1800000) count("saved");
    candidates.delete(id);
  }
}
