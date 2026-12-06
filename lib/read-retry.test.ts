import { afterEach, describe, expect, it, vi } from "vitest";
import { isTransientReadError, retryTransientRead } from "./read-retry";

describe("transient read retry", () => {
  afterEach(() => vi.useRealTimers());

  it("retries a transient database error once after 300ms", async () => {
    vi.useFakeTimers();
    const read = vi.fn().mockRejectedValueOnce(Object.assign(new Error("reset"), { code: "ECONNRESET" })).mockResolvedValue("ok");
    const resultPromise = retryTransientRead(read);
    await vi.advanceTimersByTimeAsync(300);
    await expect(resultPromise).resolves.toBe("ok");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("does not retry non-transient errors", async () => {
    const failure = Object.assign(new Error("bad query"), { code: "42601" });
    const read = vi.fn().mockRejectedValue(failure);
    await expect(retryTransientRead(read)).rejects.toBe(failure);
    expect(read).toHaveBeenCalledTimes(1);
    expect(isTransientReadError(failure)).toBe(false);
  });

  it("propagates a second failure without retrying again", async () => {
    vi.useFakeTimers();
    const finalFailure = Object.assign(new Error("still unavailable"), { code: "08006" });
    const read = vi.fn().mockRejectedValue(Object.assign(new Error("first"), { code: "08006" })).mockRejectedValue(finalFailure);
    const resultPromise = retryTransientRead(read);
    const rejection = expect(resultPromise).rejects.toBe(finalFailure);
    await vi.advanceTimersByTimeAsync(300);
    await rejection;
    expect(read).toHaveBeenCalledTimes(2);
  });
});
