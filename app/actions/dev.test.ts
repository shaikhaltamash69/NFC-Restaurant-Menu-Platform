import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRestaurantAction } from "./dev";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  dbQuery: vi.fn(),
  connect: vi.fn(),
  clientQuery: vi.fn(),
  release: vi.fn(),
  createOwnerInvite: vi.fn(),
  logAuditEvent: vi.fn(),
}));

vi.mock("../../lib/auth/server", () => ({ auth: { getSession: mocks.getSession } }));
vi.mock("../../lib/db", () => ({ getDb: () => ({ query: mocks.dbQuery, connect: mocks.connect }) }));
vi.mock("../../lib/invites", () => ({ createOwnerInvite: mocks.createOwnerInvite }));
vi.mock("../../lib/audit", () => ({ logAuditEvent: mocks.logAuditEvent }));
vi.mock("../../lib/auth-context", () => ({ revalidateRestaurantCache: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const restaurantId = "00000000-0000-4000-8000-000000000001";

describe("createRestaurantAction owner onboarding", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ data: { user: { id: "developer-1" } } });
    mocks.dbQuery.mockResolvedValue({ rows: [{ id: "developer-1", email: "dev@example.com", role: "developer" }] });
    mocks.connect.mockResolvedValue({ query: mocks.clientQuery, release: mocks.release });
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO public.restaurants")) {
        return { rows: [{ id: restaurantId, slug: "cafe-101" }] };
      }
      if (sql.includes("SELECT id FROM public.profiles WHERE email")) return { rows: [] };
      return { rows: [] };
    });
    mocks.createOwnerInvite.mockResolvedValue({ id: "invite-1", link: "https://tapmenu.example/signup?invite=one-time" });
    mocks.logAuditEvent.mockResolvedValue(undefined);
  });

  it("creates a 48-hour owner invite when the email has no profile", async () => {
    const result = await createRestaurantAction({
      name: "Cafe 101",
      slug: "cafe-101",
      city: "",
      cuisineText: "",
      ownerEmail: "OWNER@Example.com",
      status: "draft",
    });

    expect(mocks.createOwnerInvite).toHaveBeenCalledWith(
      expect.objectContaining({ query: mocks.clientQuery }),
      { email: "owner@example.com", restaurantId, actorId: "developer-1" }
    );
    expect(mocks.clientQuery).toHaveBeenCalledWith("COMMIT");
    expect(mocks.release).toHaveBeenCalled();
    expect(result).toMatchObject({
      id: restaurantId,
      inviteEmail: "owner@example.com",
      inviteLink: "https://tapmenu.example/signup?invite=one-time",
      whatsappLink: expect.stringContaining("https://wa.me/?text="),
      mailtoLink: expect.stringContaining("mailto:owner@example.com"),
    });
  });

  it("keeps directly linking an owner profile that already exists", async () => {
    mocks.clientQuery.mockImplementation(async (sql: string) => {
      if (sql.includes("INSERT INTO public.restaurants")) {
        return { rows: [{ id: restaurantId, slug: "cafe-101" }] };
      }
      if (sql.includes("SELECT id FROM public.profiles WHERE email")) {
        return { rows: [{ id: "owner-existing" }] };
      }
      return { rows: [] };
    });

    const result = await createRestaurantAction({
      name: "Cafe 101",
      slug: "cafe-101",
      city: "",
      cuisineText: "",
      ownerEmail: "owner@example.com",
      status: "draft",
    });

    expect(mocks.clientQuery).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO public.restaurant_members"),
      [restaurantId, "owner-existing"]
    );
    expect(mocks.createOwnerInvite).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: true, id: restaurantId, slug: "cafe-101" });
  });
});
