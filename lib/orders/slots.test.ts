import { describe, expect, it } from "vitest";
import { generatePickupSlots } from "./slots";

const settings = { openTime: "09:00", closeTime: "17:00", prepMinutes: 20, slotMinutes: 10, capacity: 2 };

describe("pickup slots in India time", () => {
  it("starts after prep time and returns UTC instants", () => {
    const slots = generatePickupSlots(settings, new Date("2026-06-10T03:30:00.000Z")); // 09:00 IST
    expect(slots[0].toISOString()).toBe("2026-06-10T03:50:00.000Z");
  });
  it("omits full slots and stops before closing time", () => {
    const now = new Date("2026-06-10T10:20:00.000Z"); // 15:50 IST
    const full = new Map([["2026-06-10T10:30:00.000Z", 2]]);
    const slots = generatePickupSlots({ ...settings, closeTime: "16:20", prepMinutes: 0 }, now, full);
    expect(slots.map((slot) => slot.toISOString())).toEqual(["2026-06-10T10:20:00.000Z", "2026-06-10T10:40:00.000Z"]);
  });
  it("supports overnight hours and rejects invalid settings", () => {
    const overnight = generatePickupSlots({ ...settings, openTime: "22:00", closeTime: "02:00", prepMinutes: 0 }, new Date("2026-06-10T20:00:00.000Z"));
    // At 01:30 IST we are already inside the overnight service window.
    expect(overnight[0].toISOString()).toBe("2026-06-10T20:00:00.000Z");
    expect(() => generatePickupSlots({ ...settings, slotMinutes: 0 })).toThrow();
  });
});
