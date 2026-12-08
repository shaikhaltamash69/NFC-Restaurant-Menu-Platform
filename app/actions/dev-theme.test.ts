import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), query: vi.fn(), redirect: vi.fn() }));
vi.mock("../../lib/auth/server", () => ({ auth: { getSession: mocks.getSession } }));
vi.mock("../../lib/db", () => ({ getDb: () => ({ query: mocks.query }) }));
vi.mock("@/lib/auth/server", () => ({ auth: { getSession: mocks.getSession } }));
vi.mock("@/lib/db", () => ({ getDb: () => ({ query: mocks.query }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { updateRestaurantThemeAction } from "./dev";

describe("Theme Studio action security", () => {
  beforeEach(() => {
    mocks.getSession.mockResolvedValue({ data: { user: { id: "owner-user" } } });
    mocks.query.mockResolvedValue({ rows: [{ id: "owner-user", role: "owner", email: "owner@example.test" }] });
    mocks.redirect.mockImplementation((to: string) => { throw new Error(`REDIRECT:${to}`); });
  });

  it("rejects an owner before theme data can be saved", async () => {
    await expect(updateRestaurantThemeAction("restaurant-1", { malicious: true })).rejects.toThrow("REDIRECT:/unauthorized?reason=dev-only");
    expect(mocks.query).toHaveBeenCalledTimes(1);
    expect(mocks.query.mock.calls[0][0]).toContain("SELECT id, email, role FROM public.profiles");
  });
});
