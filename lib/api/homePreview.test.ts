import { afterEach, expect, it, vi } from "vitest";
import { homePreview } from "./homePreview";

afterEach(() => vi.unstubAllGlobals());

it("sends just the first visible public cards and totals to the client", async () => {
  const items = Array.from({ length: 100 }, (_, id) => ({ id: String(id) }));
  const request = vi.fn().mockResolvedValue(Response.json({
    latest: { items, total: 15000 }, today: { items: items.slice(0, 20), total: 45 },
  }));
  vi.stubGlobal("fetch", request);
  expect((await homePreview()).initial).toEqual({
    latest: { items: items.slice(0, 8), total: 15000 },
    today: { items: items.slice(0, 3), total: 45 },
  });
  expect(request).toHaveBeenCalledTimes(1);
  const [url, init] = request.mock.calls[0];
  expect(url.pathname).toBe("/activities/home");
  expect(init.credentials).toBe("omit");
  expect(init.headers).toBeUndefined();
});

it("keeps a browser fallback when the public API is unavailable", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockRejectedValueOnce(new Error("timeout")));
  expect((await homePreview()).initial).toBeNull();
  expect((await homePreview()).initial).toBeNull();
});
