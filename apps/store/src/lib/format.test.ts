import { describe, expect, it } from "vitest";
import { aed, dateLabel, formatDecimal, isZero, ratePercent, unlockLabels } from "./format";

describe("money formatting (strings, never floats)", () => {
  it("groups and pads decimals", () => {
    expect(formatDecimal("1250.5")).toBe("1,250.50");
    expect(formatDecimal("42")).toBe("42.00");
    expect(formatDecimal("42", false)).toBe("42");
    expect(formatDecimal("42.10", false)).toBe("42.10");
    expect(formatDecimal("1234567.89")).toBe("1,234,567.89");
  });
  it("does not lose precision on large or awkward values", () => {
    expect(formatDecimal("9007199254740993.10")).toBe("9,007,199,254,740,993.10");
    expect(formatDecimal("0.10")).toBe("0.10");
  });
  it("returns a dash for anything that is not a decimal", () => {
    expect(formatDecimal(null)).toBe("-");
    expect(formatDecimal("abc")).toBe("-");
    expect(aed(undefined)).toBe("-");
  });
  it("formats AED", () => {
    expect(aed("600.00")).toBe("AED 600");
    expect(aed("600.00", true)).toBe("AED 600.00");
    expect(aed("6106.8", true)).toBe("AED 6,106.80");
  });
  it("detects zero", () => {
    expect(isZero("0.00")).toBe(true);
    expect(isZero(null)).toBe(true);
    expect(isZero("0.01")).toBe(false);
  });
  it("shows a configured VAT rate as a percentage", () => {
    expect(ratePercent("0.05")).toBe("5%");
    expect(ratePercent("0.0525")).toBe("5.25%");
    expect(ratePercent("0.15")).toBe("15%");
    expect(ratePercent("")).toBe("");
  });
  it("formats dates and tolerates bad ones", () => {
    expect(dateLabel("2026-12-20T10:00:00Z")).toMatch(/2026/);
    expect(dateLabel("nope")).toBe("-");
  });
});

describe("unlockLabels", () => {
  it("turns what an item unlocks into readable lines", () => {
    expect(unlockLabels({ tasks: true, projects: 10, maxSeats: 5, report_type: "full" })).toEqual(["Tasks", "Projects: 10", "Max seats: 5", "Report type: full"]);
  });
  it("leaves out what is not unlocked, and copes with nothing", () => {
    expect(unlockLabels({ tasks: false, notes: "" })).toEqual([]);
    expect(unlockLabels(null)).toEqual([]);
  });
});
