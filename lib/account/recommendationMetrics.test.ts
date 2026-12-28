import { it, expect, vi, afterEach } from "vitest";
import { attribute,connectMetrics,confirmedSaves,count } from "./recommendationMetrics";
import { connectFit,recordFit } from "../hooks/useFitHistory";
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it("batches counts only, filters unrelated saves and stops after logout",async()=>{
  vi.useFakeTimers();
  vi.stubGlobal("window",new EventTarget());
  const controller=new AbortController();
  const send=vi.fn(async()=>{});
  connectMetrics(send,controller.signal);
  count("viewed"); attribute("a",true);
  confirmedSaves([],["a","b"]);
  confirmedSaves([],["a"]);
  await vi.advanceTimersByTimeAsync(1600);
  expect(send.mock.calls).toEqual([[{viewed:1,clicked:1,saved:1}]]);
  count("viewed");
  controller.abort();
  await vi.advanceTimersByTimeAsync(1600);
  expect(send).toHaveBeenCalledTimes(1);
});

it("retries failed actions on focus and ignores different owners",async()=>{
  vi.stubGlobal("window",new EventTarget());
  const controller=new AbortController();
  const send=vi.fn(async()=>({rows:[],savedAt:{},plannedAt:{}}));
  connectFit("alex",send,controller.signal);
  await Promise.resolve();
  send.mockRejectedValueOnce(new Error("offline"));
  recordFit("alex","a","apply");
  recordFit("other","b","dismiss");
  await new Promise(resolve=>setTimeout(resolve,0));
  window.dispatchEvent(new Event("focus"));
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(send).toHaveBeenCalledTimes(3);
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({id:"a",action:"apply"}));
  controller.abort();
});
