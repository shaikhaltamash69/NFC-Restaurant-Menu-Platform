import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireDevContext } from "../../../../lib/auth-context";
import { runMenuStorageCheck } from "../../../../lib/storage";
import { POST } from "./route";

vi.mock("../../../../lib/auth-context", () => ({ requireDevContext: vi.fn() }));
vi.mock("../../../../lib/storage", () => ({ runMenuStorageCheck: vi.fn() }));

describe("POST /api/dev/storage-check", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires developer context and returns only statuses and an error code", async () => {
    vi.mocked(runMenuStorageCheck).mockResolvedValue({
      putStatus: 200, getStatus: 403, deleteStatus: null, errorCode: "STORAGE_GET_403",
    });
    const response = await POST();
    expect(requireDevContext).toHaveBeenCalledOnce();
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      putStatus: 200, getStatus: 403, deleteStatus: null, errorCode: "STORAGE_GET_403",
    });
  });

  it("never starts storage work when developer authorization fails", async () => {
    vi.mocked(requireDevContext).mockRejectedValueOnce(new Error("redirect to login"));
    await expect(POST()).rejects.toThrow("redirect to login");
    expect(runMenuStorageCheck).not.toHaveBeenCalled();
  });
});
