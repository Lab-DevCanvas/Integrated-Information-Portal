import { it, expect, vi, afterEach } from "vitest";
import {
  attribute,
  connectMetrics,
  confirmedSaves,
  count,
} from "./recommendationMetrics";
import { connectFit, recordFit } from "../hooks/useFitHistory";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("batches counts only, filters unrelated saves and stops after logout", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  const controller = new AbortController();
  const send = vi.fn(async () => {});
  connectMetrics(send, controller.signal);
  count("viewed", "80");
  attribute("a", true, "80");
  count("viewed", "50");
  confirmedSaves([], ["a", "b"]);
  confirmedSaves([], ["a"]);
  await vi.advanceTimersByTimeAsync(1600);
  expect(send.mock.calls).toEqual([
    [{ band: "80", viewed: 1, clicked: 1, saved: 1 }],
    [{ band: "50", viewed: 1, clicked: 0, saved: 0 }],
  ]);
  count("viewed", "80");
  controller.abort();
  await vi.advanceTimersByTimeAsync(1600);
  expect(send).toHaveBeenCalledTimes(2);
});

it("retries failed actions on focus and ignores different owners", async () => {
  vi.stubGlobal("window", new EventTarget());
  const controller = new AbortController();
  const send = vi.fn(async () => ({ rows: [], savedAt: {}, plannedAt: {} }));
  connectFit("alex", send, controller.signal);
  await Promise.resolve();
  send.mockRejectedValueOnce(new Error("offline"));
  recordFit("alex", "a", "apply");
  recordFit("other", "b", "dismiss");
  await new Promise((resolve) => setTimeout(resolve, 0));
  window.dispatchEvent(new Event("focus"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(send).toHaveBeenCalledTimes(3);
  expect(send).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: "a", action: "apply" }),
  );
  controller.abort();
});
it("keeps variants distinct through bookmark confirmation", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", new EventTarget());
  const controller = new AbortController();
  const send = vi.fn(async () => {});
  connectMetrics(send, controller.signal);
  count("viewed", "80", "A");
  count("viewed", "80", "B");
  attribute("x", true, "80", "B");
  confirmedSaves([], ["x"]);
  await vi.advanceTimersByTimeAsync(1600);
  expect(send.mock.calls).toEqual([
    [{ variant: "A", band: "80", viewed: 1, clicked: 0, saved: 0 }],
    [{ variant: "B", band: "80", viewed: 1, clicked: 1, saved: 1 }],
  ]);
  controller.abort();
});
