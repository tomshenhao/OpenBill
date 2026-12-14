import { describe, expect, test } from "vitest";
import { readCarCertificate, resolveCarField } from "../src/domain/insurance/car-certificate.ts";
import { fictionalCarAgreedValueRows, fictionalCarCompositeFooterRows, fictionalCarLabelledRows, fictionalCarLayout, fictionalCarRows, fictionalRegistration } from "./fixtures/ami-car-certificate.ts";

function read(rows = fictionalCarRows()) {
  const result = readCarCertificate([fictionalCarLayout(rows)]);
  if ("issue" in result) throw new Error("Expected the fictional AMI Car certificate");
  return result.certificate;
}

describe("AMI Car Certificate of Currency", () => {
  test("reads two facts from the labelled composite value without inferring a currency", () => {
    const page = fictionalCarLayout(fictionalCarAgreedValueRows());
    for (const items of [page.items, [...page.items].reverse()]) {
      expect(readCarCertificate([{ ...page, items }])).toMatchObject({ certificate: { fields: {
        vehicleDescription: { value: "2034 Demo Motors Meadow" },
        basis: { status: "explicit", value: "agreed", evidence: [{ page: 1 }] },
        sumInsured: { status: "explicit", value: "43275.00", evidence: [{ page: 1 }] },
        currency: { status: "not-found" },
      } } });
    }
  });

  test.each([["NZ$43,275.50", "43275.50"], ["NZD 43275", "43275.00"]])("reads explicit currency in a split value span (%s)", (printed, amount) => {
    expect(read(fictionalCarAgreedValueRows([[385, printed], [300, "Agreed Value:"], [42, "Sum Insured:"]]))).toMatchObject({
      sumInsuredHasDollarSign: false, fields: { basis: { value: "agreed" }, sumInsured: { value: amount }, currency: { value: "NZD" } },
    });
  });

  test.each(["$4,32,75", "$0", "-$12", "$", "$43,275.321", "$43,275."])("keeps a malformed agreed amount unresolved (%s)", (printed) => {
    const { fields } = read(fictionalCarAgreedValueRows([[42, "Sum Insured:"], [300, "Agreed Value: " + printed]]));
    expect(fields.sumInsured.status).toBe("unreadable");
    expect(fields.basis.status).toBe("unreadable");
  });

  test("bounds composite extraction and preserves duplicate and conflict handling", () => {
    const rows = fictionalCarAgreedValueRows();
    rows[10] = "Sum Insured: Agreed Value: $43,275";
    expect(read(rows).fields.sumInsured).toMatchObject({ status: "explicit", value: "43275.00" });
    rows[11] = "Sum Insured: $39,200 (Market Value)";
    expect(read(rows).fields).toMatchObject({ sumInsured: { status: "conflicting" }, basis: { status: "conflicting" } });
    rows[10] = [];
    rows[11] = [];
    rows[13] = [[42, "Sum Insured:"], [300, "Agreed Value:"], [500, "$43,275"]];
    rows[16] = "Sum Insured: Agreed Value: $98,234";
    expect(read(rows).fields.sumInsured.status).toBe("unreadable");
    rows[13] = [[42, "Sum Insured: Agreed Value:"], [500, "$43,275"]];
    expect(read(rows).fields.sumInsured.status).toBe("unreadable");
    rows[13] = [[42, "Sum Insured:"], [300, "Agreed Value: $43,275 or $12,000"]];
    expect(read(rows).fields.sumInsured.status).toBe("unreadable");
    rows[13] = "Sum Insured:";
    rows[14] = [[300, "Agreed Value: $43,275"]];
    expect(read(rows).fields.sumInsured.status).toBe("unreadable");
    rows[13] = "Market Value";
    rows[14] = [];
    expect(read(rows).fields).toMatchObject({ basis: { value: "market" }, sumInsured: { status: "not-found" } });
  });
  test("identifies split headings and a legal name between footer cells without selectable AMI branding", () => {
    const page = fictionalCarLayout();
    const result = readCarCertificate([{ ...page, items: [...page.items].reverse() }]);
    expect(result).toMatchObject({ certificate: {
      identity: { page: 1, document: { kind: "certificate" } },
      brand: { value: "AMI", evidence: { page: 1 } },
      insurer: { value: "IAG New Zealand Limited", evidence: { page: 1 } },
    } });
  });

  test("accepts a complete split IAG disclosure beside page metadata emitted earlier in the PDF stream", () => {
    expect(read(fictionalCarCompositeFooterRows()).insurer.evidence.page).toBe(1);
    const composite = fictionalCarRows();
    composite[composite.length - 1] = [[45, "Page 1 of 1 | IAG New Zealand Limited (IAG) | Certificate information", 8, -388]];
    expect(read(composite).insurer.evidence.page).toBe(1);
  });

  test("recognises the AMI car certificate when policy fields have labels but lack the expected standalone section heading", () => {
    expect(read(fictionalCarLabelledRows()).fields).toMatchObject({
      cover: { status: "explicit", value: "comprehensive" },
      vehicleDescription: { status: "explicit", value: "2032 Rimu Motorworks Poto LX" },
      basis: { status: "explicit", value: "agreed" },
    });
  });

  test("reads distinct dates, comprehensive cover, vehicle details and agreed value with fixed page references", () => {
    const { fields } = read();
    for (const [key, value] of Object.entries({
      cover: "comprehensive", issueDate: "2036-10-11", startDate: "2036-10-14", endDate: "2037-10-14",
      year: "2032", make: "Rimu Motorworks", model: "Poto LX", registration: fictionalRegistration,
      basis: "agreed", sumInsured: "24870.50", currency: "NZD", interestedParty: "stated",
    })) {
      expect(fields[key as keyof typeof fields], key).toMatchObject({ status: "explicit", value, evidence: [{ page: 1 }] });
    }
    expect(JSON.stringify(fields)).not.toContain("Fictional Rata Finance");
    expect(JSON.stringify(fields)).not.toContain("185.40");
    expect(JSON.stringify(fields)).not.toContain("980.00");
    expect(fields).not.toHaveProperty("premium");
    expect(fields).not.toHaveProperty("excess");
  });

  test("keeps a bare dollar amount, its basis, and currency distinct and rejects an invalid date", () => {
    const rows = fictionalCarRows();
    rows[6] = "Cover effective date: 29 February 2037";
    rows[7] = "Payment due date: 15 October 2036";
    rows[13] = "Vehicle sum insured: $19,492";
    rows[14] = "Valuation basis: Market Value";
    const { fields } = read(rows);
    expect(fields.startDate.status).toBe("unreadable");
    expect(fields.endDate.status).toBe("not-found");
    expect(fields.sumInsured).toMatchObject({ value: "19492.00" });
    expect(fields.basis).toMatchObject({ value: "market" });
    expect(fields.currency.status).toBe("not-found");
  });

  test("does not substitute nearby premiums or claim amounts for a blank insured value", () => {
    const rows = fictionalCarRows();
    rows[13] = "Vehicle sum insured";
    rows[14] = "Claim payment: $75,000";
    const { fields } = read(rows);
    expect(fields.sumInsured).toMatchObject({ status: "unreadable", evidence: [{ page: 1 }] });
    expect(fields.basis.status).toBe("not-found");
  });

  test("reads a valuation qualifier on the sum-insured row and an explicitly absent interested party", () => {
    const rows = fictionalCarRows();
    rows[13] = "Sum insured: $19,492 (Market Value)";
    rows[14] = "Interested party: None noted";
    rows[12] = "Currency: New Zealand dollars";
    const { fields } = read(rows);
    expect(fields.sumInsured).toMatchObject({ status: "explicit", value: "19492.00" });
    expect(fields.basis).toMatchObject({ status: "explicit", value: "market", evidence: [{ page: 1 }] });
    expect(fields.currency).toMatchObject({ status: "explicit", value: "NZD" });
    expect(fields.interestedParty).toMatchObject({ status: "explicit", value: "none" });
  });

  test("retains ambiguous values and gives manual edits their own provenance", () => {
    const rows = fictionalCarRows();
    rows[12] = "Policy end date: 16 October 2037";
    const { endDate } = read(rows).fields;
    expect(endDate).toMatchObject({ status: "conflicting", candidates: [
      { value: "2037-10-14", evidence: [{ page: 1 }] }, { value: "2037-10-16", evidence: [{ page: 1 }] },
    ] });
    expect(resolveCarField("endDate", endDate, "2037-10-18")).toEqual({ status: "user", value: "2037-10-18", evidence: [] });
    expect(resolveCarField("endDate", endDate, "2037-02-29").status).toBe("invalid");
    expect(resolveCarField("endDate", endDate, "").status).toBe("cleared");
  });

  test.each(["Your Contents Insurance", "Your House Insurance", "Your Travel Insurance", "Renewal Policy Schedule"])(
    "rejects the unsupported heading %s even if IAG appears in the footer",
    (title) => {
      const rows = fictionalCarRows();
      if (title === "Renewal Policy Schedule") rows[2] = title;
      else rows.splice(0, 2, title);
      expect(readCarCertificate([fictionalCarLayout(rows)])).toEqual({ issue: "unsupported" });
    },
  );

  test("rejects a certificate with IAG only in the body and rejects multiple pages", () => {
    const rows = fictionalCarRows();
    rows[rows.length - 1] = "IAG New Zealand Limited (IAG)";
    expect(readCarCertificate([fictionalCarLayout(rows)])).toEqual({ issue: "unsupported" });
    expect(readCarCertificate([fictionalCarLayout(), fictionalCarLayout()])).toEqual({ issue: "unsupported" });
  });

  test("rejects a conflicting provider, a generic car certificate, and incomplete labelled evidence", () => {
    const other = fictionalCarRows();
    other[3] = [[45, "Insurance provider:"], [290, "Fictional Harbour Insurance"]];
    const generic = fictionalCarRows();
    generic.splice(0, 2, "Car Insurance");
    const ambiguous = fictionalCarLabelledRows();
    ambiguous[9] = "Vehicle description";
    for (const rows of [other, generic, ambiguous]) {
      expect(readCarCertificate([fictionalCarLayout(rows)])).toEqual({ issue: "unsupported" });
    }
  });
});
