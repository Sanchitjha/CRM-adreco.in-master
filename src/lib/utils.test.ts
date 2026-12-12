import { describe, expect, it } from "vitest";
import { formatINR } from "@/lib/utils";

describe("formatINR", () => {
  it("groups the digits the Indian way and shows a whole amount without paise", () => {
    expect(formatINR(1850000)).toBe("₹18,50,000");
    expect(formatINR(7000)).toBe("₹7,000");
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR("100000")).toBe("₹1,00,000");
    expect(formatINR(1450000.0)).toBe("₹14,50,000");
  });

  it("shows both figures of the paise whenever there are any", () => {
    expect(formatINR(3544944.2)).toBe("₹35,44,944.20");
    expect(formatINR(540754.2)).toBe("₹5,40,754.20");
    expect(formatINR(12.5)).toBe("₹12.50");
    expect(formatINR(0.05)).toBe("₹0.05");
    expect(formatINR("87810.4")).toBe("₹87,810.40");
    expect(formatINR(1234.56)).toBe("₹1,234.56");
  });

  it("rounds to the paisa, and counts an amount that rounds to a whole rupee as whole", () => {
    expect(formatINR(10.456)).toBe("₹10.46");
    expect(formatINR(99.999)).toBe("₹100");
    expect(formatINR(100.004)).toBe("₹100");
  });

  it("keeps the sign of a negative amount", () => {
    expect(formatINR(-87810)).toBe("₹-87,810");
    expect(formatINR(-12.5)).toBe("₹-12.50");
  });

  it("gives a dash when there is no amount", () => {
    expect(formatINR(null)).toBe("—");
    expect(formatINR(undefined)).toBe("—");
    expect(formatINR("")).toBe("—");
    expect(formatINR("abc")).toBe("—");
    expect(formatINR(Number.NaN)).toBe("—");
  });
});
