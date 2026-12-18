import { describe, expect, it } from "vitest";
import { maskId } from "./mask";

describe("maskId", () => {
  it("keeps the last 4 characters, masks the rest", () => {
    expect(maskId("234567890123")).toBe("••••••••0123");
  });

  it("masks short values entirely", () => {
    expect(maskId("123")).toBe("•••");
  });

  it("passes through null/undefined", () => {
    expect(maskId(null)).toBeNull();
    expect(maskId(undefined)).toBeNull();
  });
});
