import { syntheticPdf } from "./electricity-bills.ts";

export const travelPrivateTokens = [
  "FICTIONAL PERSON RIMU", "FICTIONAL PERSON TAWA", "FICTIONAL-TRAVEL-ID-13009", "999 Fictional Travel Lane",
  "fictional-travel@example.invalid", "01/02/1984", "Fictional Health Detail",
];
type Row = string | readonly (readonly [number, string, number?, number?])[];
type FixtureOptions = { endorsement?: boolean; oldIssue?: boolean; conflicts?: boolean; paid?: boolean; product?: string; attachedWording?: boolean; medical?: boolean };
export function travelCertificatePages({ endorsement = true, oldIssue = false, conflicts = false, paid = true, product = "International Comprehensive Single Trip", attachedWording = false, medical = false }: FixtureOptions = {}): Row[][] {
  const pages: Row[][] = [[
    "Southern Cross Travel Insurance", "Certificate of Insurance",
    [[42, "International Comprehensive"], [250, "Single Trip"]],
    "Issued and underwritten by Southern Cross Benefits Limited",
    `Policy number: ${travelPrivateTokens[2]}`,
    `Contact: ${travelPrivateTokens[4]}`,
    `Address: ${travelPrivateTokens[3]}`,
    `Policy issue date: ${oldIssue ? "28/06/2026" : "4 August 2026"}`,
    "Covered destinations: Japan; Singapore", "Journey dates: 08/12/2026 to 20 December 2026",
    [[42, "Insurance start date"], [330, "Insurance end date"]],
    [[42, "4 August 2026"], [330, "21.12.2026"]],
    [[42, "Standard excess"], [265, "NZD $175.00"]],
    "Policy Wording: Effective from 12 July 2025",
    "Pre-existing medical conditions: See separate Medical Assessment.",
    "Selected benefits",
    [[42, "Cancelling or changing your journey"], [260, "YES"]],
    [[42, "Cancellation limit"], [260, "$6,300"]],
    [[42, "Skiing and snowboarding cover"], [260, "NO"]],
    [[42, "Moped and motorbike cover"], [260, "YES"]],
    [[42, "Cruise cover"], [260, "Check wording"]],
    [[42, "Specified high-value items"], [260, "NO"]],
    [[42, "Other optional cover"], [260, "NO"]],
    "General travel advice: comprehensive medical or baggage limits must be checked in the wording.",
  ], [
    "Certificate continued", "Insured travellers",
    [[42, "No."], [120, "Traveller name"], [390, "Date of birth"]],
    [[42, "1"], [120, travelPrivateTokens[0]], [390, travelPrivateTokens[5]]],
    [[42, "2"], [120, travelPrivateTokens[1]]],
    "End of insured travellers", "Premium and tax invoice", "Premium components exclude GST",
    [[42, "Base policy premium"], [264, "$190.00"]],
    [[42, "Optional benefit premiums"], [264, "$30.00"]],
    [[42, "Specified-item premiums"], [264, "$0.00"]],
    [[42, "Pre-existing condition additional premium"], [365, "$0.00"]],
    [[42, "GST amount"], [264, "$33.00"]],
    [[42, "Total premium (including GST)"], [264, "$253.00"]],
    ...(paid ? ["Total premium paid: $253.00"] : ["Quoted premium: $253.00", "Balance due: $253.00"]),
    ...(conflicts ? ["Total premium paid: $280.00"] : []),
  ]];
  if (product !== "International Comprehensive Single Trip") pages[0][2] = product;
  if (endorsement) pages.push([
    "Southern Cross Travel Insurance", "TravelCare Delay Assist", "Endorsement", "Effective from 1 July 2026",
    "This endorsement accompanies the International Comprehensive Single Trip wording effective 12 July 2025.",
    "A delay of two hours or more on a registered flight",
    "can trigger a $50 digital voucher for each eligible traveller.",
    "This voucher is independent of a claim under the base policy and does not affect other claims.",
  ], [
    "SCTI Endorsement - TravelCare Delay Assist NZ 2",
    "Benefit period: the 24 hours ending at scheduled departure.",
    "Register each flight and its eligible travellers at least 24 hours before scheduled departure.",
    "Limits: 10 flights, 8 eligible travellers and NZD 800 per base policy.",
    "Look for an SMS or email, then use the portal to select and redeem a voucher.",
  ], [
    "SCTI Endorsement - TravelCare Delay Assist NZ 3", "Exclusions",
    "A delay outside the benefit period or an unregistered flight does not qualify.",
    "The optional benefit table on this page is an example: Cruise cover YES.",
  ]);
  if (attachedWording) pages.push(["Southern Cross Travel Insurance", "International Comprehensive Single Trip", "Your travel insurance policy document", "Effective from 12 July 2025", "Total premium paid: $100.00"]);
  if (medical) pages.push(["Southern Cross Travel Insurance", "Medical Assessment", travelPrivateTokens[6], "Total premium paid: $500.00"]);
  return pages;
}

export function travelCertificatePdf(options?: FixtureOptions) {
  return syntheticPdf(travelCertificatePages(options));
}

export function separatedSctiPages(options?: Omit<FixtureOptions, "product">) {
  const pages = travelCertificatePages(options);
  const extras = pages[0].splice(14, 9);
  pages[0].splice(0, 4,
    "Certificate of Insurance",
    "This fictional certificate summarises your International",
    "  Comprehensive  insurance for the journey below.",
    "Policy details",
    [[42, "Policy   type"], [305, "Single Trip"]],
    [[42, "Issuing agent"], [305, "Southern Cross Travel Insurance"]],
  );
  extras[1] = "Your extras";
  pages[1].splice(1, 0, extras[1], extras[0], ...extras.slice(2));
  return pages;
}

export function separatedSctiPdf(options?: Omit<FixtureOptions, "product">) {
  // A fictional raster logo with no text operator or brand artwork.
  const graphic = "q 24 0 0 15 545 760 cm BI /W 2 /H 2 /BPC 8 /CS /RGB /F /AHx ID 256950f1f8e9419562ffffff> EI Q";
  const pages = separatedSctiPages(options);
  // Emit the value cells first in the PDF stream while preserving their visual positions.
  pages[0] = pages[0].map((row) => typeof row === "string" ? row : [...row].reverse());
  return syntheticPdf(pages, false, undefined, graphic);
}

export function sctiExtractionPages() {
  const pages = separatedSctiPages();
  pages[0].splice(6, pages[0].length - 6,
    "Policy number: " + travelPrivateTokens[2],
    [[42, "Destinations"], [111, "covered"], [300, "China, Spain"]],
    [[42, "Journey start and"], [300, "21 December 2026 to"]],
    [[42, "end dates"], [300, "16 January 2027"]],
    [[42, "Insurance start and end dates"], [300, "14/10/2026 - 16/01/2027"]],
    [[42, "Standard excess:"], [300, "NZD 200"]],
    "Travellers",
    [[42, "Traveller name"], [385, "Date of birth"]],
    [[42, travelPrivateTokens[0]], [385, travelPrivateTokens[5]]],
    [[42, travelPrivateTokens[1]], [385, "15/05/1989"]],
    [[42, "FICTIONAL PERSON MIRO"], [385, "07/03/2011"]],
  );
  pages[1] = [
    "Certificate continued", "Extras",
    [[42, "Extra"], [245, "Selection"], [371, "Cover limit"], [495, "Premium"]],
    [[42, "Cancelling or changing"], [245, "Selected"], [371, "NZD 12,000"], [495, "NZD 136.53"]],
    [[42, "your journey"]],
    [[42, "Specified high-value items"], [245, "None added"]],
    [[42, "Moped/motorbike"], [245, "Not Selected"]],
    [[42, "Skiing/snowboarding"], [245, "Not Selected"]],
    [[42, "Cruise"], [245, "Not Selected"]],
    [[42, "Pre-existing conditions"], [245, "Separate Medical"]],
    [[245, "Assessment referenced"]],
    "Premium breakdown",
    [[42, "Description"], [300, "Amount"], [460, "Notes"]],
    [[42, "Base premium"], [300, "NZD 431.26"]],
    [[42, "Cancellation/change upgrade"], [300, "NZD 136.53"]],
    "Tax invoice",
    [[42, "Total premium paid"], [300, "NZD 567.79"]],
    [[42, "GST"], [300, "NZD 0.00"]],
  ];
  pages[2] = [
    "Southern Cross Travel Insurance", "TravelCare Delay Assist", "Endorsement",
    "Effective date: 01/07/2026",
    "Underlying policy: International Comprehensive Single Trip",
    "Policy wording effective 12 July 2025",
    "The delay trigger is 2 hours or more for a registered flight.",
    "Each eligible traveller may receive a NZD 50 digital voucher.",
    "This benefit does not affect claims under the base policy.",
  ];
  pages[3] = [
    "SCTI Endorsement - TravelCare Delay Assist NZ 2",
    "Benefit period: the 24 hours ending at scheduled departure.",
    "Register each eligible flight and traveller at least",
    "24 hours before scheduled departure.",
    "Up to 10 flights can be registered.",
    "Up to 8 eligible travellers may be registered.",
    "The overall voucher cap is NZD 800 per policy.",
    "Look for an SMS or email, then select and redeem a voucher in the portal.",
  ];
  return pages;
}

export function sctiExtractionPdf(pages = sctiExtractionPages()) {
  return syntheticPdf(pages.map((rows) => rows.map((row) => typeof row === "string" ? row : [...row].reverse())));
}

export function sctiOffsetTablePages() {
  const pages = sctiExtractionPages();
  pages[0].splice(7, 5,
    [[42, "Field"], [300, "Value"], [485, "Notes"]],
    [[42, "Destinations covered"], [300, "China, Spain", 12, -7]],
    [[42, "Journey start date"], [300, "21 December 2026", 12, -6]],
    [[42, "Journey end date"], [300, "16 January 2027", 12, -6]],
    [[42, "Insurance start date"], [300, "14 October 2026", 12, -6]],
    [[42, "Insurance end date"], [300, "16 January 2027", 12, -6]],
    [[42, "Standard excess:"], [300, "NZD 200"]],
  );
  pages[0].push("Page 1 of 5");
  pages[1].splice(0, 2, ...Array.from({ length: 13 }, () => "Fictional continuation information."),
    "Your optional cover:");
  const breakdown = pages[1].indexOf("Premium breakdown");
  pages[1][breakdown] = "Premium details:";
  pages[1][breakdown + 1] = [[42, "Description"], [352, "Amount"], [485, "Notes"]];
  pages[1][breakdown + 2] = [[42, "Base premium"], [322, "NZD 431.26"]];
  pages[1][breakdown + 3] = [[42, "Cancellation/change upgrade"], [322, "NZD 136.53"]];
  pages[1][breakdown + 4] = "Tax invoice:";
  pages[3].splice(2, 5,
    "Registration is required at least 24 hours prior to scheduled departure.",
    "You may register up to 10 flights per policy.",
    "The maximum is 8 registered travellers per policy.",
    "The voucher cap is NZD 800 for each policy.",
  );
  return pages;
}

export function sctiSectionReconstructionPages() {
  const pages = sctiOffsetTablePages();
  pages[0].splice(7, pages[0].length - 7,
    [[42, "Field"], [300, "Value"], [474, "Notes"]],
    [[42, "Destination"], [112, "( s )"], [145, "covered"], [300, "China, Spain", 12, -6]],
    "Date your",
    [[45, "journey starts"], [300, "21 December 2026"]],
    [[42, "Date your"], [105, "journey ends"], [300, "16 January 2027", 12, -6]],
    [[42, "Date your insurance"], [300, "14 October 2026"]],
    "starts",
    [[42, "Date your insurance ends"], [300, "16 January 2027", 12, -6]],
    [[42, "Standard excess"], [300, "NZD 200"]],
    "Travellers",
    [[42, "First name"], [185, "Surname"], [390, "Age"]],
    [[61, "Fictional"], [185, "Rimu"], [409, "45"]],
    [[61, "Fictional"], [185, "Kauri"], [409, "38"]],
    [[61, "Fictional"], [185, "Miro"], [409, "12"]],
    "Page 1 of 5",
  );
  pages[1] = [
    "Fictional policy continuation",
    "Specified items",
    "None added",
    "Cancelling or changing your",
    "journey cover",
    [[42, "Field"], [300, "Value"], [474, "Notes"]],
    [[42, "Cover selected"], [300, "Selected"]],
    [[42, "Your cover limit"], [300, "NZD 12,000"], [474, "NZD 777.11"]],
    "Other optional extras",
    [[42, "Extra"], [300, "Selection"], [474, "Notes"]],
    [[42, "Moped/motorbike"], [300, "Not Selected"]],
    [[42, "Skiing/snowboarding"], [300, "Not Selected"]],
    [[42, "Cruise"], [300, "Not Selected"]],
    "Pre-existing medical conditions",
    "See separate Medical Assessment",
    "Premium",
    [[42, "Description"], [300, "Amount (NZD)"], [474, "Notes"]],
    [[42, "Base premium"], [300, "NZD 431.26"], [474, "NZD 999.22"]],
    [[42, "Cancelling or changing your journey cover"], [300, "NZD 136.53"]],
    "Tax invoice",
    [[42, "Description"], [300, "Amount"]],
    [[42, "Total premium"], [300, "NZD 567.79"]],
    [[42, "Total premium paid"], [300, "NZD 567.79"]],
    [[42, "GST"], [300, "NZD 0.00"]],
    "How to reach us",
    [[42, "Base premium"], [300, "NZD 888.33"]],
  ];
  pages[2][6] = "The delay trigger is at least two hours for a registered flight.";
  pages[3] = [
    ...Array.from({ length: 8 }, () => "Fictional continuation paragraph."),
    "Conditions and limitations",
    "Benefit period: the 24 hours ending at scheduled departure.",
    "Registration is required at least 24 hours prior to scheduled departure.",
    "You may register up to 10 flights per policy.",
  ];
  pages[4] = [
    "Fictional continuation paragraph.",
    "There is a maximum of 8 registered travellers per policy.",
    "The digital voucher cap is NZD 800 for each policy.",
    "Exclusions apply outside the benefit period or if the flight was not registered.",
  ];
  return pages;
}

export function sctiSectionReconstructionPdf(filteredLabel = false) {
  const pages = sctiSectionReconstructionPages().map((rows) => rows.map((row) => typeof row === "string" ? row : [...row].reverse()));
  const artwork = filteredLabel ? "BT /F1 12 Tf 0 1 -1 0 580 680 Tm (Issue date) Tj ET" : "";
  return syntheticPdf(pages, false, undefined, artwork);
}

export function sctiFinalAcceptancePages() {
  const pages = sctiSectionReconstructionPages();
  pages[0].splice(-6, 6,
    "Insured travellers",
    [[42, "Traveller name"], [378, "Date of"]],
    [[378, "birth"]],
    [[48, travelPrivateTokens[0]], [383, "17/02/1984", 12, -6]],
    [[48, travelPrivateTokens[1]], [383, "22/05/1988", 12, -6]],
    [[48, "FICTIONAL PERSON MIRO"], [383, "14/07/2012", 12, -6]],
    "Page 1 of 5",
  );
  pages[1] = [
    "Fictional policy continuation",
    "Specified high-value items",
    [[63, "No additional items have been specified."]],
    "Cancelling or changing your journey cover",
    [[42, "Cover"], [248, "Selection"], [335, "Maximum cover"], [501, "Notes"]],
    [[42, "Cancelling or changing your journey"], [248, "Selected"], [335, "NZD 12,000"], [501, "NZD 777"]],
    "Other optional extras",
    [[42, "Extra"], [300, "Selection"], [474, "Notes"]],
    [[42, "Moped/motorbike"], [300, "Not Selected"]],
    [[42, "Skiing/snowboarding"], [300, "Not Selected"]],
    [[42, "Cruise"], [300, "Not Selected"]],
    "Pre-existing medical conditions",
    [[63, "Your Medical Assessment has been"]],
    [[63, "provided separately."]],
    "Premium",
    [[42, "Description"], [331, "Charge (NZD)"], [471, "Notes"]],
    [[42, "International Comprehensive Single Trip"], [331, "NZD 431.26"], [471, "NZD 888"]],
    [[42, "Cancellation/change additional premium"], [331, "NZD 136.53"], [471, "NZD 12,000"]],
    "Tax invoice",
    [[42, "Description"], [300, "Amount"]],
    [[42, "Total premium"], [300, "NZD 567.79"]],
    [[42, "Total premium paid"], [300, "NZD 567.79"]],
    [[42, "GST"], [300, "NZD 0.00"]],
  ];
  pages[2][7] = "The NZD 50 digital voucher benefit applies to all eligible travellers.";
  pages[3].splice(9, 3,
    "Benefit period: 24 hours before and ending at the scheduled departure.",
    "Register your flight and covered travellers on the portal prior to the benefit period.",
    "You can register at most 10 flights per policy.",
    "After a qualifying delay, use the email or SMS and redeem your voucher in the portal.",
  );
  return pages;
}

export function sctiFieldAssociationPages(explicitDeadline = true) {
  const pages = sctiFinalAcceptancePages();
  pages[0].splice(-7, 7, "Insured travellers", [[45, "Traveller name"]],
    [[49, "Fictional Pounamu"]], [[49, "Fictional Rimu"]], [[49, "Fictional Tawa"]], "Page 1 of 5");
  pages[1][2] = [[300, "None added"]];
  pages[1][4] = [[42, "Cover or option"], [335, "Your cover"], [505, "Notes"]];
  pages[1][5] = [[42, "Cancelling or changing your journey"], [335, "NZD 12,000"]];
  pages[1][12] = [[300, "See your separate Medical"]];
  pages[1][13] = [[300, "Assessment"]];
  pages[1].splice(15, 3,
    [[42, "Premium component"], [330, "Premium amount (NZD)"], [500, "Notes"]],
    "Your base",
    [[45, "policy"], [330, "NZD 431.26"], [500, "NZD 777.00"]],
    "Cancellation / change",
    [[45, "(optional upgrade)"], [330, "NZD 136.53"]],
  );
  pages[2].push("Benefit period: the 24-hour interval ending at scheduled departure.");
  pages[3].splice(9, 2,
    [[43, "Register each eligible flight and traveller"], [420, "Fictional note."]],
    [[43, explicitDeadline ? "no later than 24 hours before scheduled departure." : "prior to the benefit period."], [420, "Further notes."]],
  );
  return pages;
}

export function sctiFinalCompatibilityPages() {
  const pages = sctiFieldAssociationPages();
  pages[0].splice(-6, 6, "Insured travellers",
    "Traveller 1", [[45, "Name"], [180, "Fictional Pounamu"]],
    "Traveller 2", [[45, "Name"], [180, "Fictional Rimu"]],
    "Traveller 3", [[45, "Name"], [180, "Fictional Tawa"]], "Page 1 of 5");
  pages[1] = [
    "Fictional policy continuation",
    [[42, "Extra"], [295, "Selection"], [462, "Notes"]],
    "Specified high-value items",
    [[295, "None added"], [462, "Fictional notes."]],
    "Cancelling or changing your journey cover",
    [[42, "Your selected cancellation/change cover", 10], [325, "NZD 9,500"]],
    "Other optional extras",
    [[42, "Extra"], [295, "Selection"], [462, "Notes"]],
    [[42, "Moped/motorbike"], [295, "Not Selected"]],
    [[42, "Skiing/snowboarding"], [295, "Not Selected"]],
    [[42, "Cruise"], [295, "Not Selected"]],
    "Pre-existing medical conditions",
    [[295, "Your Medical Assessment"], [495, "Fictional note."]],
    [[295, "was sent in a separate document."], [495, "Fictional note."]],
    "Premium",
    [[42, "Premium component"], [326, "Premium amount (NZD)"], [490, "Notes"]],
    [[42, "International Comprehensive"], [326, "NZD 421.15"], [490, "NZD 9,100"]],
    [[42, "Cancelling or changing your journey", 10], [326, "NZD 117.70"]],
    [[42, "– extra charge"]],
    "Tax invoice",
    [[42, "Description"], [300, "Amount"]],
    [[42, "Total premium"], [300, "NZD 538.85"]],
    [[42, "Total premium paid"], [300, "NZD 538.85"]],
    [[42, "GST"], [300, "NZD 0.00"]],
  ];
  return pages;
}

export function travelTextItems(pages: Row[][]) {
  return pages.map((rows) => rows.flatMap((row, index) => {
    const cells = typeof row === "string" ? [[42, row] as const] : row;
    return cells.map(([x, str, size = 12, offset = 0]) => ({ str, width: str.length * size / 2.35, transform: [size, 0, 0, size, x, 750 - index * 16 + offset] }));
  }).reverse());
}
