import { describe, expect, it } from "vitest";
import { financialYearLabel } from "./financial-year";

describe("financialYearLabel", () => {
  it("returns the current FY for a date in April or later", () => {
    expect(financialYearLabel(new Date(2026, 3, 1))).toBe("26-27");
    expect(financialYearLabel(new Date(2026, 11, 18))).toBe("26-27");
  });

  it("returns the prior FY for a date before April", () => {
    expect(financialYearLabel(new Date(2026, 0, 15))).toBe("25-26");
    expect(financialYearLabel(new Date(2026, 2, 31))).toBe("25-26");
  });
});
