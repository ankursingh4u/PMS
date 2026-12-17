import { describe, expect, it } from "vitest";
import { splitGst } from "./gst";

describe("splitGst", () => {
  it("splits intra-state tax into equal CGST and SGST", () => {
    const result = splitGst(100000, 18, false);
    expect(result.cgst).toBe(9000);
    expect(result.sgst).toBe(9000);
    expect(result.igst).toBe(0);
    expect(result.total).toBe(118000);
  });

  it("charges IGST only for inter-state", () => {
    const result = splitGst(100000, 18, true);
    expect(result.cgst).toBe(0);
    expect(result.sgst).toBe(0);
    expect(result.igst).toBe(18000);
    expect(result.total).toBe(118000);
  });
});
