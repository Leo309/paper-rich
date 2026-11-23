import { describe, expect, it } from "vitest";
import { addMonths, monthsBetween } from "./months";

describe("monthsBetween", () => {
  it("counts whole months between two month keys", () => {
    expect(monthsBetween("2005-01", "2025-01")).toBe(240);
    expect(monthsBetween("2024-11", "2025-02")).toBe(3);
  });

  it("is negative when the end is before the start", () => {
    expect(monthsBetween("2025-02", "2024-11")).toBe(-3);
  });
});

describe("addMonths", () => {
  it("rolls over year boundaries and keeps two-digit months", () => {
    expect(addMonths("2024-11", 3)).toBe("2025-02");
    expect(addMonths("2025-01", -1)).toBe("2024-12");
    expect(addMonths("2005-01", 0)).toBe("2005-01");
  });
});
