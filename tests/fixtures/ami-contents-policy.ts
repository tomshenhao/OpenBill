import { syntheticPdf } from "./electricity-bills.ts";
import type { ContentsDocumentKind } from "../../src/domain/insurance/contents-policy.ts";

type Cell = readonly [x: number, text: string, fontSize?: number, baselineOffset?: number];
type Row = string | Cell[];

export const contentsPrivateTokens = ["Fictional Leaseholder Rata", "Fictional Road 98", "FAKE-CONT-1859", "fictional-private-filename.pdf"];

export function amiContentsCertificatePages(): Row[][] {
  return [[
    "AMI",
    "Certificate of",
    "Currency",
    "Contents Insurance",
    "Certificate details",
    [[42, "Issue date"], [320, "7 March 2034"]],
    "Period of insurance",
    [[252, "From"], [425, "To"]],
    [[425, "8 June 2034"], [252, "8 June 2033"]],
    [[42, "Contents sum insured"], [320, "NZ$72,653.00"]],
    [[42, "Insured property"], [320, contentsPrivateTokens[1]]],
    [[42, "Insured parties"], [320, contentsPrivateTokens[0]]],
    [[42, "Policy number"], [320, contentsPrivateTokens[2]]],
    "Insurer: IAG New Zealand Limited",
  ], [
    "Notes",
    "Certificate provisions describe the policy as at the issue date.",
    "Total premium: $777.10",
    "Contents sum insured: $999,999.00",
  ]];
}

export function amiContentsRenewalPages(): Row[][] {
  return [[
    "AMI Contents Insurance",
    "Your Renewal Policy Schedule",
    "Policy details",
    "Date issued: 26/05/2034",
    "Renewal period: from 17 June 2034 to 17 June 2035",
    [[42, "Insured property reference"], [355, contentsPrivateTokens[1]]],
    [[42, "Policy number"], [355, contentsPrivateTokens[2]]],
    "This Renewal Policy Schedule must be read together with the Policy Wording.",
    "Policy wording edition: AMI1997/3 02/33",
    "Your contents cover",
    [[42, "Contents sum insured"], [355, "NZD 82,719"]],
    [[42, "Cover level"], [355, "Contents Plus"]],
    "Insured by IAG New Zealand Limited",
  ], [
    "Premium breakdown",
    [[42, "Description"], [350, "Amount"], [480, "Notes"]],
    [[350, "$518.62"], [42, "Base premium"]],
    [[42, "Fire and Emergency New Zealand Levy"], [350, "$44.63"]],
    [[42, "GST"], [350, "$84.49"]],
    [[42, "Total premium"], [350, "$647.74"]],
    [[42, "Amount due"], [350, "$672.84"]],
    "Payment details",
    "Payment due by: 12 June 2034",
    [[42, "Payment frequency"], [350, "Monthly"]],
    "Instalment options: Monthly, fortnightly or half-yearly",
    "Amount per instalment: $56.07",
    "Notes",
    "Base premium: $9,999.00",
    "Payment is subject to acceptance.",
  ], [
    "Property declarations",
    [[42, "Detail"], [350, "Value"], [485, "Notes"]],
    [[42, "Who lives in the home?"], [350, "Owner lives in the home"]],
    [[42, "Property type"], [350, "Townhouse, Terrace House or Duplex"]],
    [[42, "Number of storeys"], [350, "2"]],
    [[42, "Security arrangements"], [350, "Monitored alarm"]],
    [[42, "Declared contents stored away"], [350, "Yes"]],
    [[42, "Contents stored away amount"], [350, "$1,349.00"]],
    "Your contents excesses",
    [[42, "Excess"], [350, "Amount"], [480, "Notes"]],
    [[42, "Standard excess"], [350, "$482.00"]],
    [[42, "Special excess"], [350, "$643.00"]],
    [[42, "Methamphetamine"], [350, "$1,876.00"]],
    [[42, "Contamination Excess"], [480, "$9,999.00"]],
    [[42, "Non-NHI Act Property"]],
    [[42, "Natural Hazard Damage Excess"], [350, "$2,973.00"]],
    [[42, "Unoccupied property excess"], [350, "$946.00"]],
  ], [
    "Your optional benefits",
    [[42, "Benefit"], [350, "Added to your policy"], [490, "Notes"]],
    [[42, "Lifestyle block contents and"]],
    [[350, "YES"], [42, "tools of trade"], [490, "Some details may apply."]],
    [[42, "Excess-free spectacles, dentures"], [350, "NO"]],
    [[42, "and hearing aids"], [490, "YES"]],
    "Notes",
    "Lifestyle block contents and tools of trade: No",
    "Excess-free spectacles, dentures and hearing aids: Yes",
  ]];
}

export function amiContentsPdf(pages = amiContentsRenewalPages()) {
  return syntheticPdf(pages);
}

export function amiContentsTimedRenewalPages(): Row[][] {
  const pages = amiContentsRenewalPages();
  pages[0].splice(3, 2,
    [[42, "Field"], [310, "Value"], [505, "Notes"]],
    "Issue Date: 2 February 2036",
    [[42, "Policy Start Date"], [310, "19 February 2036"], [420, "12:00 am"], [505, "Reviewed separately"]],
    [[42, "Policy End Date"], [310, "midnight on 19 February 2037"]],
  );
  pages[1][5] = [[42, "PREMIUM TOTAL (Incl. GST)"], [350, "$647.74"]];
  pages[1][8] = "Payment due by: 12 February 2036";
  pages[2].unshift("Period of Insurance: 19 February 2036 00:00 to 19 February 2037 at midnight");
  pages.push(["Fictional schedule continued."], ["Fictional schedule ended."]);
  return pages;
}

export function amiContentsWrappedDatePages(): Row[][] {
  const pages = amiContentsTimedRenewalPages();
  pages[0].splice(3, 4,
    "Issue Date: 2 February 2036",
    [[42, "Policy"], [230, "19"], [263, "February"]],
    [[42, "start"], [230, "2036"], [274, "12 : 00"], [329, "am"]],
    [[42, "Policy"], [90, "end 19 February 2037 12:00am"]],
    "Previous policy expiry: 18 February 2036",
  );
  pages[2].splice(0, 1,
    "Period of",
    "Insurance",
    [[42, "From"], [230, "19 February"]],
    [[230, "2036 12:00am"]],
    "To 19 February 2037 12:00am",
  );
  return pages;
}

export function amiContentsLogoOnlyPages(kind: ContentsDocumentKind): Row[][] {
  if (kind === "currency-certificate") {
    const pages = amiContentsCertificatePages();
    pages[0].splice(0, 4, "Your Contents Insurance", "Certificate of Currency");
    pages[0].pop();
    pages[1].push("Legal insurer: IAG New Zealand Limited");
    return pages;
  }
  const pages = amiContentsRenewalPages();
  pages[0].splice(0, 2, [[42, "Your"], [106, "renewal"]], [[42, "Contents"], [103, "Insurance"]], "Policy Schedule");
  return pages;
}

export function amiContentsLogoOnlyPdf(kind: ContentsDocumentKind) {
  // Draw a fictional vector mark with no selectable brand name.
  return syntheticPdf(amiContentsLogoOnlyPages(kind), false, undefined, "0 0 0 rg 44 768 23 12 re f");
}

export function contentsLayout(pages: Row[][]) {
  return pages.map((page) => page.flatMap((row, index) => {
    const cells: Cell[] = typeof row === "string" ? [[42, row]] : row;
    return cells.map(([x, str, fontSize = 12, baselineOffset = 0]) => ({
      str, transform: [fontSize, 0, 0, fontSize, x, 750 - index * 16 + baselineOffset], width: str.length * fontSize * 0.5,
    }));
  }));
}
