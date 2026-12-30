import { describe, expect, it } from "@jest/globals";

import { formatWeightFromKg, kgToLb, lbToKg, weightToKg } from "@/core/logic/units";

describe("units", () => {
  it("round-trips pounds that used to show up as x.999", () => {
    expect(kgToLb(lbToKg(80))).toBe(80);
    expect(formatWeightFromKg(lbToKg(80), "lb")).toBe("80");
    expect(kgToLb(lbToKg(135))).toBe(135);
    expect(formatWeightFromKg(lbToKg(82.5), "lb")).toBe("82.5");
  });

  it("round-trips plate weights through kilogram storage", () => {
    for (let lb = 0.25; lb <= 400; lb += 0.25) {
      expect(kgToLb(lbToKg(lb))).toBe(lb);
    }
  });

  it("keeps a kilogram entry in kilograms", () => {
    expect(weightToKg(20.5, "kg")).toBe(20.5);
    expect(formatWeightFromKg(20.5, "kg")).toBe("20.5");
    expect(formatWeightFromKg(lbToKg(80), "kg")).toBe("36.287");
  });
});
