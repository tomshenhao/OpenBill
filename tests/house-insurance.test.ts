import { describe, expect, it } from "vitest";
import { emptyManualHousePolicy, evidenceStates, formatHouseMoney, houseEventGroups, housePremiumEquivalents, readManualHousePolicy, reviewedEventState } from "@/domain/insurance/house";
import { formatNzdAmountOnBlur, parseNzdCents } from "@/domain/nzd";

describe("house policy evidence", () => {
  it("starts all eleven distinct house events as not verified without applicable wording", () => {
    expect(new Set(Object.values(houseEventGroups).flat()).size).toBe(11);
    for (const state of evidenceStates) {
      expect(reviewedEventState(state, "", "clause 2")).toBe("unverified");
      expect(reviewedEventState(state, "2026 edition", " ")).toBe("unverified");
      expect(reviewedEventState(state, "2026 edition", "clause 2")).toBe(state);
    }
  });
});

describe("manual house policy review", () => {
  it("shows annual, monthly and weekly equivalents with two-decimal NZD formatting", () => {
    const annual = readManualHousePolicy({ ...emptyManualHousePolicy, premium: "NZ$1,500" }).amounts.premium;
    expect(annual).toBe(150000);
    const { monthly, weekly } = housePremiumEquivalents(150000);
    expect({ monthly, weekly }).toEqual({ monthly: 12500, weekly: 2885 });
    for (const locale of ["en-NZ", "zh-Hans-NZ"]) {
      expect(formatHouseMoney(150000, locale)).toBe("NZ$1,500.00");
      expect(formatHouseMoney(monthly, locale)).toBe("NZ$125.00");
      expect(formatHouseMoney(weekly, locale)).toBe("NZ$28.85");
    }
  });

  it("groups amounts in both languages while preserving cents and missing or invalid drafts", () => {
    for (const locale of ["en-NZ", "zh-Hans-NZ"]) {
      expect(formatNzdAmountOnBlur("750000", locale)).toBe("750,000");
      expect(formatNzdAmountOnBlur("NZ$ 1820.10", locale)).toBe("1,820.10");
      expect(parseNzdCents(formatNzdAmountOnBlur("1820.10", locale))).toBe(182010);
      expect(formatNzdAmountOnBlur("", locale)).toBe("");
      expect(formatNzdAmountOnBlur("18,20", locale)).toBe("18,20");
    }
  });

  it("preserves missing and invalid amounts and allows a zero standard excess", () => {
    for (const premium of ["0", "abc", "-10", "17,00", "1e3", "1.234"]) {
      const review = readManualHousePolicy({ ...emptyManualHousePolicy, premium });
      expect(review.invalid).toEqual(["premium"]);
      expect(review.amounts.premium).toBeNull();
    }
    expect(readManualHousePolicy(emptyManualHousePolicy).amounts.sumInsured).toBeNull();
    const review = readManualHousePolicy({ ...emptyManualHousePolicy, sumInsured: "0", standardExcess: "0" });
    expect(review.invalid).toEqual(["sumInsured"]);
    expect(review.amounts.standardExcess).toBe(0);
  });
});
