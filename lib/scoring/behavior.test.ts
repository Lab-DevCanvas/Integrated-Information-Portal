import { expect, it, vi } from "vitest";
import { actions, learnedPreferences } from "./behavior";
import { recordFit } from "../hooks/useFitHistory";

it("counts one vote per item and excludes own positive feedback", () => {
  const weights = actions([{id:"a", action:"view", at:1}], ["a","b"], ["a","c"]);
  const adjust = learnedPreferences(weights, ["영상","개발"], {
    a:{영상:.7,개발:.61}, b:{영상:.65}, c:{영상:.68},
  });
  expect(adjust("a","영상")).toBe(5);
  expect(adjust("other","영상")).toBe(6);
  expect(adjust("other","개발")).toBe(0);
});

it("dismissal overrides saves and weak evidence cannot transfer", () => {
  const weights = actions([{id:"a",action:"dismiss",at:1}], ["a"], []);
  const adjust = learnedPreferences(weights, ["영상"], {a:{영상:.55}});
  expect(adjust("a","영상")).toBe(-8);
  expect(adjust("other","영상")).toBe(0);
});

it("keeps accounts separate and permits undo", () => {
  const storage = new Map<string,string>();
  vi.stubGlobal("localStorage",{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)});
  try {
    recordFit("one","x","dismiss");
    recordFit("one","x","view");
    recordFit("two","x","apply");
    expect(storage.get("fit-v1:one")).toContain("dismiss");
    recordFit("one","x","reset");
    expect(storage.get("fit-v1:one")).toBe("[]");
    expect(storage.get("fit-v1:two")).toContain("apply");
  } finally { vi.unstubAllGlobals(); }
});

it("keeps fresh dismissals even with many bookmarks", () => {
  const saved = Array.from({length:100}, (_,i) => String(i));
  const weights = actions([{id:"0",action:"dismiss",at:1}], saved, []);
  expect([...weights].at(-1)).toEqual(["0",-4]);
});

it("halves a two-week-old vote, expires views and discounts undated saves", () => {
  const now=40*86400000;
  const weights=actions([{id:"expired",at:1,action:"view"},{id:"recent",at:now,action:"dismiss"}],
    ["old","new","undated"],[],{savedAt:{old:now-14*86400000,new:now},plannedAt:{}},now);
  expect([...weights.values()].sort()).toEqual([-4,1,1,2]);
  expect(weights.has("expired")).toBe(false);
});

it("selects the 50 most recent timestamps", () => {
  const ids=Array.from({length:60},(_,i)=>String(i));
  const weights=actions([],ids,[],{savedAt:Object.fromEntries(ids.map(id=>[id,100-Number(id)])),plannedAt:{}},110);
  expect(weights.size).toBe(50);
  expect(weights.has("0")).toBe(true);
  expect(weights.has("59")).toBe(false);
});
