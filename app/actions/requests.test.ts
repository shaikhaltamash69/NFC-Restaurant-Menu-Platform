import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireDevContext } from "../../lib/auth-context";
import { getDb } from "../../lib/db";
import {
  approveAccessRequestAction,
  assignRestaurantToProfileAction,
  deleteAccessRequestAction,
  deleteUnassignedProfileAction,
  purgeHandledAccessRequestsAction,
  reopenAccessRequestAction,
  updateAccessRequestStatusAction,
} from "./requests";

vi.mock("../../lib/auth-context", () => ({ requireDevContext: vi.fn() }));
vi.mock("../../lib/db", () => ({ getDb: vi.fn() }));
vi.mock("../../lib/invites", () => ({ createOwnerInvite: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const requireDevMock = vi.mocked(requireDevContext);
const getDbMock = vi.mocked(getDb);
const uuid = "00000000-0000-4000-8000-000000000001";

describe("developer-only access request actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireDevMock.mockRejectedValue(new Error("developer required"));
  });

  const actions = [
    ["approve request", () => approveAccessRequestAction({ id: uuid, mode: "create", restaurantName: "Cafe Spice" })],
    ["reject or mark spam", () => updateAccessRequestStatusAction({ id: uuid, status: "rejected" })],
    ["delete request", () => deleteAccessRequestAction(uuid)],
    ["reopen invitation", () => reopenAccessRequestAction(uuid)],
    ["assign a profile", () => assignRestaurantToProfileAction({ userId: "profile-1", restaurantId: uuid, role: "owner" })],
    ["delete an unassigned profile", () => deleteUnassignedProfileAction("profile-1")],
    ["purge handled requests", () => purgeHandledAccessRequestsAction()],
  ] as const;

  it.each(actions)("rejects a non-developer attempting to %s before database access", async (_name, action) => {
    await expect(action()).rejects.toThrow("developer required");
    expect(getDbMock).not.toHaveBeenCalled();
  });
});
