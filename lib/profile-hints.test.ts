import { describe, expect, it } from "vitest";
import { getProfileHints } from "./profile-hints";

describe("admin profile hints", () => {
  it("warns when the city is missing from the address", () => {
    expect(getProfileHints({ name: "Cafe 101", address: "Royal Oasis, Malad", city: "Mumbai" }))
      .toHaveLength(1);
  });

  it("does not warn when city and business links match the restaurant", () => {
    expect(getProfileHints({
      name: "Bawal Biryani",
      address: "Malad, Mumbai",
      city: "Mumbai",
      instagramUrl: "instagram.com/bawalbiryani",
      websiteUrl: "https://bawalbiryani.in",
    })).toEqual([]);
  });

  it("gives non-blocking hints for social links that look unrelated", () => {
    expect(getProfileHints({
      name: "Bombay Spice House",
      city: "Mumbai",
      address: "Andheri, Mumbai",
      instagramUrl: "instagram.com/unrelatedbrand",
      websiteUrl: "https://anotherbrand.example",
    })).toHaveLength(2);
  });
});
