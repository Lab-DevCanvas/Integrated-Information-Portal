import { afterEach, expect, it, vi } from "vitest";
import { initialSession, readMemberHome } from "./memberHome";
const auth = vi.hoisted(() => ({ restoreSession:vi.fn(), getAccount:vi.fn() }));
vi.mock("@/lib/auth/client", () => auth);
afterEach(() => {vi.unstubAllGlobals();vi.resetAllMocks();});
const body = {account:{account_id:"one"},profile:{account_id:"one"},items:[],prepared:[],similarities:{}};

it("consumes the preloaded home once for concurrent auth consumers", async () => {
  vi.stubGlobal("window", {memberHomeRequest: Promise.resolve(Response.json(body))});
  const sessions = await Promise.all([initialSession(), initialSession()]);
  expect(sessions[0].home).toEqual(body);
  expect(sessions[1]).toEqual(sessions[0]);
  expect(window.memberHomeRequest).toBeUndefined();
  expect(auth.restoreSession).not.toHaveBeenCalled();
});
it("rejects mismatched identities", async () => {
  await expect(readMemberHome(Response.json({...body,profile:{account_id:"two"}}))).rejects.toThrow();
});
it("restores an expired access session before retrying the member endpoint", async () => {
  vi.stubGlobal("window",{memberHomeRequest:Promise.resolve(new Response(null,{status:401}))});
  auth.restoreSession.mockResolvedValue(true);
  const send = vi.fn().mockResolvedValue(Response.json(body));
  vi.stubGlobal("fetch",send);
  expect((await initialSession()).home).toEqual(body);
  expect(auth.restoreSession).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
});
